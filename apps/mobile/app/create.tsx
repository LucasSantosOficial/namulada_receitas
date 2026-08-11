import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  AiRecipeDraft,
  CreateRecipeInput,
  Ingredient,
  RecipeCategory,
  RecipeSource,
} from '@namulada/shared';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';
import { CATEGORIES, normalizeCategory } from '@/lib/category';
import { isoToBrDate, maskBrDate, brDateToIso, isValidBrDate } from '@/lib/date';
import { defaultSwatch } from '@/theme/swatches';
import * as repo from '@/db/recipesRepo';
import { aiApi, friendlyAiError } from '@/services/api';
import { useAudioRecorder, pickImageFromLibrary, takePhoto } from '@/services/media';
import {
  Button,
  CategoryInput,
  ColorPicker,
  MediaCaptureButton,
  type CaptureState,
  useToast,
} from '@/components';

/**
 * Tela 4 — Criar/Editar receita.
 * Reaproveitada para edição via query param `?id=`. Inclui captura assistida
 * por IA (ditar áudio, importar foto/print para OCR) e ColorPicker.
 */
export default function CreateRecipeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!id;
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  // Campos do formulário
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('');
  const [prepTime, setPrepTime] = useState('');
  const [servings, setServings] = useState('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([{ name: '', quantity: '' }]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [color, setColor] = useState<string>(defaultSwatch.ink);
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [source, setSource] = useState<RecipeSource>('manual');
  const [author, setAuthor] = useState('');
  // Data de criação no formato BR (DD/MM/AAAA). Pré-preenchida com hoje na criação.
  const [createdAtBr, setCreatedAtBr] = useState(() => isoToBrDate(new Date().toISOString()));
  // Vezes preparada (texto numérico) — só editável no modo edição.
  const [usageCount, setUsageCount] = useState('0');

  const [touchedTitle, setTouchedTitle] = useState(false);
  const [saving, setSaving] = useState(false);

  // Importar de um link
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);

  // Estados das capturas de IA
  const [audioState, setAudioState] = useState<CaptureState>('idle');
  const [photoState, setPhotoState] = useState<CaptureState>('idle');
  const recorder = useAudioRecorder();
  const [recording, setRecording] = useState(false);

  // Cancela qualquer gravação em andamento ao fechar a tela (evita gravação
  // órfã e restaura o audio mode). Best-effort.
  useEffect(() => {
    return () => {
      recorder.cancel().catch(() => {
        // já parado/descarregado — ok
      });
    };
  }, [recorder]);

  // Carrega receita ao editar.
  useEffect(() => {
    if (!id) return;
    repo
      .getById(id)
      .then((r) => {
        if (!r) return;
        setTitle(r.title);
        setDescription(r.description ?? '');
        setCategory(r.category);
        setPrepTime(r.prepTimeMinutes ? String(r.prepTimeMinutes) : '');
        setServings(r.servings ? String(r.servings) : '');
        setIngredients(r.ingredients.length ? r.ingredients : [{ name: '', quantity: '' }]);
        setSteps(r.steps.length ? r.steps : ['']);
        setColor(r.color ?? defaultSwatch.ink);
        setPhotoUri(r.photoUri);
        setSource(r.source ?? 'manual');
        setAuthor(r.author ?? '');
        setCreatedAtBr(isoToBrDate(r.createdAt) || isoToBrDate(new Date().toISOString()));
        setUsageCount(String(r.usageCount ?? 0));
      })
      .catch(() => toast.show('Não foi possível carregar a receita para edição.'));
  }, [id, toast]);

  const titleInvalid = touchedTitle && title.trim().length === 0;
  const canSave = title.trim().length > 0 && !saving;

  /* ----------------------- listas dinâmicas ----------------------- */
  const updateIngredient = (i: number, patch: Partial<Ingredient>) => {
    setIngredients((prev) => prev.map((ing, idx) => (idx === i ? { ...ing, ...patch } : ing)));
  };
  const addIngredient = () => setIngredients((prev) => [...prev, { name: '', quantity: '' }]);
  const removeIngredient = (i: number) =>
    setIngredients((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev));

  const updateStep = (i: number, value: string) =>
    setSteps((prev) => prev.map((s, idx) => (idx === i ? value : s)));
  const addStep = () => setSteps((prev) => [...prev, '']);
  const removeStep = (i: number) =>
    setSteps((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev));

  /* ----------------------- IA: aplicar draft ---------------------- */
  const applyDraft = (draft: AiRecipeDraft, newSource: RecipeSource) => {
    if (draft.title) setTitle(draft.title);
    if (draft.description) setDescription(draft.description);
    if (draft.category) setCategory(draft.category);
    if (draft.prepTimeMinutes) setPrepTime(String(draft.prepTimeMinutes));
    if (draft.servings) setServings(String(draft.servings));
    if (draft.ingredients && draft.ingredients.length) setIngredients(draft.ingredients);
    if (draft.steps && draft.steps.length) setSteps(draft.steps);
    if (draft.author) setAuthor(draft.author);
    if (draft.createdAt) {
      const br = isoToBrDate(draft.createdAt);
      if (br) setCreatedAtBr(br);
    }
    setSource(newSource);
  };

  /* ----------------------- IA: importar de link ------------------- */
  const onImportUrl = async () => {
    const url = importUrl.trim();
    if (!url) {
      toast.show('Cole o link da receita primeiro.');
      return;
    }
    try {
      setImporting(true);
      const result = await aiApi.importUrl(url);
      // Importação web não é áudio nem foto: tratamos como entrada manual revisável.
      applyDraft(result.draft, 'manual');
      toast.show('Receita importada! Revise os campos.');
    } catch (e) {
      console.warn('[create] importação de link falhou:', e);
      toast.show(friendlyAiError(e));
    } finally {
      setImporting(false);
    }
  };

  /* ----------------------- IA: ditar áudio ------------------------ */
  const onPressAudio = async () => {
    if (recording) {
      // parar e transcrever
      try {
        setAudioState('processing');
        const audio = await recorder.stop();
        setRecording(false);
        const result = await aiApi.transcribeAudio(audio);
        applyDraft(result.draft, 'audio');
        setAudioState('success');
        toast.show('Áudio transcrito! Revise os campos.');
        setTimeout(() => setAudioState('idle'), 1500);
      } catch (e) {
        setRecording(false);
        setAudioState('error');
        // Mostra a mensagem real (rede/servidor/gravação) e loga para diagnóstico.
        console.warn('[create] transcrição de áudio falhou:', e);
        toast.show(friendlyAiError(e));
      }
      return;
    }
    // iniciar gravação
    try {
      setAudioState('requesting');
      await recorder.start();
      setRecording(true);
      setAudioState('idle');
    } catch (e) {
      setAudioState('error');
      if (Platform.OS === 'web') toast.show(friendlyAiError(e));
      else Alert.alert('Microfone', friendlyAiError(e));
    }
  };

  /* ----------------------- IA: foto/print OCR --------------------- */
  const onPressPhotoOcr = () => {
    // No web não existe câmera nativa e o Alert.alert do RN não renderiza
    // botões; além disso o seletor de arquivo precisa abrir SINCRONAMENTE no
    // gesto de clique. Por isso chamamos o seletor direto, sem Alert.
    if (Platform.OS === 'web') {
      runOcr(pickImageFromLibrary);
      return;
    }
    Alert.alert('Importar para OCR', 'De onde vem a imagem?', [
      { text: 'Câmera', onPress: () => runOcr(takePhoto) },
      { text: 'Galeria', onPress: () => runOcr(pickImageFromLibrary) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const runOcr = async (getUri: () => Promise<string | null>) => {
    try {
      // Abre o seletor PRIMEIRO (sem setState antes), para não perder o gesto
      // de clique no navegador — caso contrário o browser bloqueia o diálogo.
      const uri = await getUri();
      if (!uri) {
        setPhotoState('idle');
        return;
      }
      setPhotoState('processing');
      const result = await aiApi.transcribeImage(uri);
      applyDraft(result.draft, 'photo');
      setPhotoState('success');
      toast.show('Texto extraído! Revise os campos.');
      setTimeout(() => setPhotoState('idle'), 1500);
    } catch (e) {
      setPhotoState('error');
      if (Platform.OS === 'web') toast.show(friendlyAiError(e));
      else Alert.alert('Importar foto/print', friendlyAiError(e));
    }
  };

  /* ----------------------- foto pronta ---------------------------- */
  const onPickReadyPhoto = () => {
    // Mesma situação do OCR: no web, sem Alert e abrindo o seletor direto no
    // gesto de clique.
    if (Platform.OS === 'web') {
      choosePhoto(pickImageFromLibrary);
      return;
    }
    Alert.alert('Foto da receita pronta', 'De onde vem a imagem?', [
      { text: 'Câmera', onPress: () => choosePhoto(takePhoto) },
      { text: 'Galeria', onPress: () => choosePhoto(pickImageFromLibrary) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };
  const choosePhoto = async (getUri: () => Promise<string | null>) => {
    try {
      // getUri() primeiro: nada de setState antes, para preservar o gesto no web.
      const uri = await getUri();
      if (uri) setPhotoUri(uri);
    } catch (e) {
      if (Platform.OS === 'web') toast.show(friendlyAiError(e));
      else Alert.alert('Foto', friendlyAiError(e));
    }
  };

  /* ----------------------- salvar --------------------------------- */
  const dateInvalid = createdAtBr.trim().length > 0 && !isValidBrDate(createdAtBr);

  const onSave = async () => {
    setTouchedTitle(true);
    if (title.trim().length === 0) return;
    if (dateInvalid) {
      Alert.alert('Data de criação', 'Use o formato DD/MM/AAAA com uma data válida.');
      return;
    }
    setSaving(true);
    try {
      const cleanIngredients = ingredients
        .map((i) => ({ name: i.name.trim(), quantity: i.quantity?.trim() || undefined }))
        .filter((i) => i.name.length > 0);
      const cleanSteps = steps.map((s) => s.trim()).filter((s) => s.length > 0);

      // Normaliza para minúsculas (convenção); categoria vazia vira "outro".
      const normalizedCategory = normalizeCategory(category) || 'outro';

      // Data: converte DD/MM/AAAA → ISO. Se vazio/inválido, fica `undefined` —
      // na criação o repo usa "agora"; na edição não tocamos o createdAt existente.
      const createdAtIso = brDateToIso(createdAtBr) ?? undefined;
      const cleanAuthor = author.trim() || undefined;

      const payload: CreateRecipeInput = {
        title: title.trim(),
        description: description.trim() || undefined,
        category: normalizedCategory,
        prepTimeMinutes: prepTime ? Number(prepTime) : undefined,
        servings: servings ? Number(servings) : undefined,
        ingredients: cleanIngredients,
        steps: cleanSteps,
        color,
        photoUri,
        source,
        author: cleanAuthor,
        createdAt: createdAtIso,
      };

      if (isEditing && id) {
        // Em edição: só envia createdAt se válido (senão mantém o existente).
        await repo.update(id, { ...payload, createdAt: createdAtIso });
        // Persiste a quantidade de uso editada (valida inteiro >= 0 no repo).
        const parsedUsage = Number(usageCount);
        if (Number.isInteger(parsedUsage) && parsedUsage >= 0) {
          await repo.setUsageCount(id, parsedUsage);
        }
        toast.show('Receita atualizada!');
      } else {
        await repo.create(payload);
        toast.show('Receita criada!');
      }
      router.back();
    } catch (e) {
      // Mostra a mensagem específica quando há uma (ex.: cota do localStorage
      // estourada no web); senão cai num texto genérico.
      const msg =
        e instanceof Error && e.message.trim().length > 0
          ? e.message
          : 'Não foi possível salvar. Tente de novo.';
      Alert.alert('Salvar', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Captura assistida por IA */}
        <Text style={styles.sectionTitle}>Entrada assistida por IA</Text>
        <View style={styles.captureRow}>
          <MediaCaptureButton
            icon={recording ? '⏺' : '🎙'}
            label={recording ? 'Parar e transcrever' : 'Ditar'}
            state={audioState}
            processingLabel="Transcrevendo…"
            onPress={onPressAudio}
          />
          <MediaCaptureButton
            icon="🖼"
            label="Importar foto/print"
            state={photoState}
            processingLabel="Lendo texto…"
            onPress={onPressPhotoOcr}
          />
        </View>

        {/* Importar de um link (URL) */}
        <Field label="Importar de um link">
          <Text style={styles.hint}>
            Cole o endereço de uma receita na web. A IA extrai o que conseguir da
            página (título, ingredientes, passos…) para você revisar.
          </Text>
          <View style={styles.importRow}>
            <TextInput
              style={[styles.input, styles.flex1]}
              value={importUrl}
              onChangeText={setImportUrl}
              placeholder="https://site.com/receita"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              editable={!importing}
            />
            <Button
              label="Importar"
              variant="secondary"
              loading={importing}
              disabled={importing || importUrl.trim().length === 0}
              onPress={onImportUrl}
              icon={<Text>🔗</Text>}
            />
          </View>
        </Field>

        {/* Título */}
        <Field label="Título *">
          <TextInput
            style={[styles.input, titleInvalid && styles.inputError]}
            value={title}
            onChangeText={setTitle}
            onBlur={() => setTouchedTitle(true)}
            placeholder="Ex.: Bolo de cenoura"
            placeholderTextColor={colors.textMuted}
          />
          {titleInvalid ? <Text style={styles.errorText}>O título é obrigatório.</Text> : null}
        </Field>

        {/* Descrição */}
        <Field label="Descrição">
          <TextInput
            style={[styles.input, styles.multiline]}
            value={description}
            onChangeText={setDescription}
            placeholder="Observações, dicas…"
            placeholderTextColor={colors.textMuted}
            multiline
          />
        </Field>

        {/* Categoria — texto livre + autocomplete das sugeridas */}
        <Field label="Categoria">
          <CategoryInput value={category} onChangeText={setCategory} suggestions={CATEGORIES} />
        </Field>

        {/* Autor e data de criação (opcionais) */}
        <View style={styles.twoCols}>
          <Field label="Criado por" style={styles.col}>
            <TextInput
              style={styles.input}
              value={author}
              onChangeText={setAuthor}
              placeholder="Ex.: Vovó Ana, site…"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
          </Field>
          <Field label="Data de criação" style={styles.col}>
            <TextInput
              style={[styles.input, dateInvalid && styles.inputError]}
              value={createdAtBr}
              onChangeText={(t) => setCreatedAtBr(maskBrDate(t))}
              placeholder="DD/MM/AAAA"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={10}
            />
            {dateInvalid ? <Text style={styles.errorText}>Data inválida.</Text> : null}
          </Field>
        </View>

        {/* Vezes preparada — só na edição (no cadastro começa em 0) */}
        {isEditing ? (
          <Field label="Vezes preparada">
            <TextInput
              style={styles.input}
              value={usageCount}
              onChangeText={(t) => setUsageCount(t.replace(/[^0-9]/g, ''))}
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </Field>
        ) : null}

        {/* Tempo e porções */}
        <View style={styles.twoCols}>
          <Field label="Tempo (min)" style={styles.col}>
            <TextInput
              style={styles.input}
              value={prepTime}
              onChangeText={(t) => setPrepTime(t.replace(/[^0-9]/g, ''))}
              placeholder="40"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </Field>
          <Field label="Porções" style={styles.col}>
            <TextInput
              style={styles.input}
              value={servings}
              onChangeText={(t) => setServings(t.replace(/[^0-9]/g, ''))}
              placeholder="8"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </Field>
        </View>

        {/* Ingredientes dinâmicos */}
        <Field label="Ingredientes">
          {ingredients.map((ing, i) => (
            <View key={i} style={styles.dynRow}>
              <TextInput
                style={[styles.input, styles.qtyInput]}
                value={ing.quantity ?? ''}
                onChangeText={(t) => updateIngredient(i, { quantity: t })}
                placeholder="Qtd"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={[styles.input, styles.flex1]}
                value={ing.name}
                onChangeText={(t) => updateIngredient(i, { name: t })}
                placeholder="Ingrediente"
                placeholderTextColor={colors.textMuted}
              />
              <RemoveButton onPress={() => removeIngredient(i)} label={`Remover ingrediente ${i + 1}`} />
            </View>
          ))}
          <Button label="Adicionar ingrediente" variant="ghost" onPress={addIngredient} icon={<Text>＋</Text>} />
        </Field>

        {/* Passos dinâmicos */}
        <Field label="Modo de preparo">
          {steps.map((step, i) => (
            <View key={i} style={styles.dynRow}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <TextInput
                style={[styles.input, styles.flex1, styles.multiline]}
                value={step}
                onChangeText={(t) => updateStep(i, t)}
                placeholder={`Passo ${i + 1}`}
                placeholderTextColor={colors.textMuted}
                multiline
              />
              <RemoveButton onPress={() => removeStep(i)} label={`Remover passo ${i + 1}`} />
            </View>
          ))}
          <Button label="Adicionar passo" variant="ghost" onPress={addStep} icon={<Text>＋</Text>} />
        </Field>

        {/* Cor do tema */}
        <Field label="Cor do tema">
          <ColorPicker value={color} onChange={setColor} />
        </Field>

        {/* Foto pronta */}
        <Field label="Foto da receita pronta">
          {photoUri ? (
            <View style={styles.photoWrap}>
              <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="cover" />
              <Button label="Remover foto" variant="ghost" onPress={() => setPhotoUri(undefined)} />
            </View>
          ) : (
            <Button label="Adicionar foto" variant="secondary" onPress={onPickReadyPhoto} icon={<Text>📷</Text>} />
          )}
        </Field>
      </ScrollView>

      {/* Rodapé: salvar */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
        <Button
          label={isEditing ? 'Salvar alterações' : 'Salvar receita'}
          size="lg"
          loading={saving}
          disabled={!canSave}
          onPress={onSave}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/* ------------------------------------------------------------------ */
/* Subcomponentes locais                                               */
/* ------------------------------------------------------------------ */

function Field({
  label,
  children,
  style,
}: {
  label: string;
  children: React.ReactNode;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.remove} hitSlop={6}>
      <Text style={styles.removeIcon}>✕</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: 96 },
  sectionTitle: { ...typography.subtitle, color: colors.text },
  captureRow: { flexDirection: 'row', gap: spacing.sm },
  field: { gap: spacing.xs },
  label: { ...typography.bodyBold, color: colors.text },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: a11y.minTouchTarget,
    ...typography.body,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  errorText: { ...typography.caption, color: colors.danger },
  hint: { ...typography.caption, color: colors.textMuted },
  importRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  multiline: { minHeight: 64, textAlignVertical: 'top' },
  twoCols: { flexDirection: 'row', gap: spacing.md },
  col: { flex: 1 },
  dynRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.sm },
  qtyInput: { width: 88 },
  flex1: { flex: 1 },
  stepNum: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  stepNumText: { ...typography.bodyBold, color: colors.primary },
  remove: {
    width: a11y.minTouchTarget,
    height: a11y.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeIcon: { fontSize: 18, color: colors.textMuted },
  photoWrap: { gap: spacing.sm },
  photo: { width: '100%', height: 180, borderRadius: radius.md },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
