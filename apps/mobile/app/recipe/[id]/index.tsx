import { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import type { RecipeRating } from '@namulada/shared';
import { colors, spacing, radius, typography, elevation } from '@/theme/tokens';
import { swatchForColor, screenTint, dividerTint } from '@/theme/swatches';
import { categoryLabel, resolveCategoryVisual } from '@/lib/category';
import { isoToBrDate } from '@/lib/date';
import { useRecipe } from '@/hooks/useRecipes';
import * as repo from '@/db/recipesRepo';
import { aiApi, friendlyAiError } from '@/services/api';
import { saveBase64Image } from '@/services/media';
import {
  Button,
  ColorPicker,
  ErrorState,
  IngredientList,
  ingredientsToShoppingList,
  MetaStat,
  RatingButtons,
  RecipeHeroHeader,
  StepList,
  useToast,
  SkeletonBlock,
} from '@/components';

/** Tela 3 — Detalhe da receita (v2 — tela inteira "vestida" com a tinta do tema). */
export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { data: recipe, loading, error, reload } = useRecipe(id);

  const [colorSheet, setColorSheet] = useState(false);
  const [generating, setGenerating] = useState(false);

  if (loading) {
    return (
      <View style={styles.loading}>
        <SkeletonBlock height={200} rounded={radius.lg} />
        <SkeletonBlock width="60%" height={26} />
        <SkeletonBlock width="40%" height={16} />
        <SkeletonBlock height={80} rounded={radius.md} />
      </View>
    );
  }

  if (error || !recipe) {
    return <ErrorState title="Não foi possível abrir a receita." message={error ?? undefined} onRetry={reload} />;
  }

  const swatch = swatchForColor(recipe.color);
  const visual = resolveCategoryVisual(recipe.category);
  const imageUri = recipe.photoUri ?? recipe.generatedImageUri;
  const screenBg = screenTint(swatch);
  const divider = dividerTint(swatch);

  const onToggleFavorite = async () => {
    await repo.toggleFavorite(recipe.id);
    reload();
  };

  const onRate = async (rating: RecipeRating) => {
    await repo.setRating(recipe.id, rating);
    reload();
  };

  const onCopyIngredients = async () => {
    const text = `Lista de compras — ${recipe.title}\n${ingredientsToShoppingList(recipe.ingredients)}`;
    await Clipboard.setStringAsync(text);
    toast.show('Ingredientes copiados!');
  };

  const onShare = async () => {
    const body = buildShareText();
    try {
      await Share.share({ title: recipe.title, message: body });
    } catch {
      await Clipboard.setStringAsync(body);
      toast.show('Receita copiada para a área de transferência.');
    }
  };

  const buildShareText = () => {
    const lines = [recipe.title];
    if (recipe.description) lines.push(recipe.description);
    lines.push('', 'Ingredientes:', ingredientsToShoppingList(recipe.ingredients));
    lines.push('', 'Modo de preparo:');
    recipe.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    return lines.join('\n');
  };

  const onChangeColor = async (colorHex: string) => {
    setColorSheet(false);
    await repo.update(recipe.id, { color: colorHex });
    reload();
  };

  const onGenerateImage = async () => {
    setGenerating(true);
    try {
      const { imageBase64 } = await aiApi.generateImage({
        title: recipe.title,
        description: recipe.description,
        ingredientsHint: recipe.ingredients.map((i) => i.name).join(', '),
      });
      // 1) salva o base64 em arquivo (file://) — valida não-vazio;
      const uri = await saveBase64Image(imageBase64);
      // 2) PERSISTE no banco (sobrevive a reloads e aparece como thumb no card);
      await repo.update(recipe.id, { generatedImageUri: uri });
      // 3) ATUALIZA a tela para a imagem aparecer.
      toast.show('Imagem gerada e anexada!');
      reload();
    } catch (e) {
      console.warn('[detail] geração de imagem falhou:', e);
      toast.show(friendlyAiError(e));
    } finally {
      setGenerating(false);
    }
  };

  const onDelete = () => {
    Alert.alert('Excluir receita?', `"${recipe.title}" será removida permanentemente.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await repo.remove(recipe.id);
            toast.show('Receita excluída.');
            // Volta para a lista; replace evita voltar a um detalhe inexistente.
            if (router.canGoBack()) router.back();
            else router.replace('/');
          } catch {
            toast.show('Não foi possível excluir a receita.');
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: screenBg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Hero com gradiente de tema (wash→washDeep) e imagem/placeholder */}
        <RecipeHeroHeader swatch={swatch} category={recipe.category} imageUri={imageUri}>
          {!imageUri ? (
            <Button
              label={generating ? 'Gerando…' : 'Gerar imagem com IA'}
              variant="secondary"
              loading={generating}
              onPress={onGenerateImage}
              icon={<Text>✨</Text>}
            />
          ) : null}
        </RecipeHeroHeader>

        <View style={styles.bodyPad}>
          {/* Cabeçalho com tinta do tema */}
          <View style={[styles.titleWrap, { backgroundColor: swatch.wash }]}>
            <Text style={[styles.category, { color: visual.ink }]}>
              {visual.emoji} {categoryLabel(recipe.category)}
            </Text>
            <Text style={styles.title}>{recipe.title}</Text>
            {recipe.description ? <Text style={styles.desc}>{recipe.description}</Text> : null}
            {recipe.author || recipe.createdAt ? (
              <Text style={styles.byline}>
                {[
                  recipe.author ? `por ${recipe.author}` : null,
                  isoToBrDate(recipe.createdAt) ? `criada em ${isoToBrDate(recipe.createdAt)}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}
          </View>

          {/* Meta */}
          <View style={styles.metaRow}>
            <MetaStat icon="⏱" value={recipe.prepTimeMinutes ? `${recipe.prepTimeMinutes} min` : '—'} label="Tempo" tint={swatch.ink} />
            <MetaStat icon="🍽" value={recipe.servings ? `${recipe.servings}` : '—'} label="Porções" tint={swatch.ink} />
            <MetaStat icon="🔥" value={`${recipe.usageCount}x`} label="Preparada" tint={swatch.ink} />
          </View>

          {/* Avaliação + favorito */}
          <RatingButtons
            rating={recipe.rating}
            onRate={onRate}
            isFavorite={recipe.isFavorite}
            onToggleFavorite={onToggleFavorite}
          />

          {/* Ações secundárias (sem duplicar "copiar" — fica no IngredientList) */}
          <View style={styles.actionsRow}>
            <Button label="Editar" tintColor={swatch.ink} onTintColor={swatch.onInk} onPress={() => router.push(`/create?id=${recipe.id}`)} icon={<Text>✏️</Text>} style={styles.flexBtn} />
            <Button label="Cor do tema" variant="secondary" onPress={() => setColorSheet(true)} icon={<Text>🎨</Text>} style={styles.flexBtn} />
          </View>
          <View style={styles.actionsRow}>
            <Button label="Compartilhar" variant="ghost" onPress={onShare} icon={<Text>📤</Text>} style={styles.flexBtn} />
            {imageUri ? (
              <Button label={generating ? 'Gerando…' : 'Nova imagem (IA)'} variant="ghost" loading={generating} onPress={onGenerateImage} icon={<Text>✨</Text>} style={styles.flexBtn} />
            ) : null}
          </View>

          {/* Listas — texto longo neutro; acentos na tinta */}
          <View style={[styles.divider, { backgroundColor: divider }]} />
          <IngredientList ingredients={recipe.ingredients} tint={swatch.ink} headingColor={swatch.ink} onCopy={onCopyIngredients} />
          <View style={[styles.divider, { backgroundColor: divider }]} />
          <StepList steps={recipe.steps} tint={swatch.ink} onInk={swatch.onInk} headingColor={swatch.ink} />

          {/* Excluir (destrutivo) */}
          <Button label="Excluir receita" variant="danger" onPress={onDelete} icon={<Text>🗑️</Text>} />
        </View>
      </ScrollView>

      {/* Rodapé fixo: iniciar preparo (ação principal na tinta do tema) */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
        <Button
          label="Iniciar preparo"
          size="lg"
          tintColor={swatch.ink}
          onTintColor={swatch.onInk}
          onPress={() => router.push(`/recipe/${recipe.id}/prepare`)}
          icon={<Text>▶️</Text>}
        />
      </View>

      {/* Sheet de cor */}
      <Modal visible={colorSheet} transparent animationType="slide" onRequestClose={() => setColorSheet(false)}>
        <Pressable style={styles.overlay} onPress={() => setColorSheet(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sheetTitle}>Cor do tema</Text>
            <ColorPicker value={recipe.color} onChange={onChangeColor} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, padding: spacing.md, gap: spacing.md, backgroundColor: colors.background },
  content: { paddingBottom: 96 },
  bodyPad: { padding: spacing.md, gap: spacing.lg },
  titleWrap: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  category: { ...typography.caption, fontWeight: '700' },
  title: { ...typography.display, color: colors.text },
  desc: { ...typography.body, color: colors.text },
  byline: { ...typography.caption, color: colors.textMuted },
  metaRow: { flexDirection: 'row', gap: spacing.sm },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  flexBtn: { flex: 1 },
  divider: { height: 1, borderRadius: radius.pill },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...(Platform.OS === 'ios' ? elevation.card : elevation.none),
  },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetTitle: { ...typography.title, color: colors.text },
});
