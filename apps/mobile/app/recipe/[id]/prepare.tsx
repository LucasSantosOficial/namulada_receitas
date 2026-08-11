import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Speech from 'expo-speech';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';
import { swatchForColor } from '@/theme/swatches';
import { useRecipe } from '@/hooks/useRecipes';
import * as repo from '@/db/recipesRepo';
import {
  Button,
  EmptyState,
  ErrorState,
  RatingButtons,
  SpeedSelector,
  type TtsSpeed,
} from '@/components';
import { ingredientsToShoppingList } from '@/components';
import type { RecipeRating } from '@namulada/shared';

/** Pausa (ms) inserida entre passos na narração automática. 0 = sem pausa. */
type StepPause = 0 | 3000 | 6000 | 10000;

const STEP_PAUSE_OPTIONS: { value: StepPause; label: string }[] = [
  { value: 0, label: 'Sem pausa' },
  { value: 3000, label: 'Curta' },
  { value: 6000, label: 'Média' },
  { value: 10000, label: 'Longa' },
];

/**
 * Tela 5 — Modo preparo.
 * Passo a passo em tipografia grande, narração por voz (expo-speech) com seletor
 * de velocidade, play/pause/anterior/próximo, e leitura opcional dos ingredientes.
 * Ao ENTRAR no modo preparo, conta como uso (incrementUsage).
 */
export default function PrepareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: recipe, loading, error, reload } = useRecipe(id);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<TtsSpeed>(1);
  const [ttsAvailable, setTtsAvailable] = useState(true);
  const [stepPause, setStepPause] = useState<StepPause>(0);
  const countedRef = useRef(false);
  // Timer da pausa entre passos (precisa ser limpo em cancelamentos).
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPauseTimer = useCallback(() => {
    if (pauseTimerRef.current != null) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }, []);

  // Monta a lista de "falas": ingredientes (1 bloco) + cada passo.
  // Memoizado por receita: só recalcula quando a receita muda de fato.
  const segments = useMemo(
    () => (recipe ? buildSegments(recipe.ingredients, recipe.steps) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recipe?.id],
  );
  const total = segments.length;
  // Conclusão detectada DURANTE o render (não dependemos do efeito): quando o
  // índice ultrapassa o último segmento, a narração terminou. Isso evita acessar
  // `segments[index]` (undefined) no render que ocorre antes de qualquer efeito.
  const isDone = total > 0 && index >= total;

  // Conta o uso uma única vez ao abrir o preparo (com passos).
  useEffect(() => {
    if (recipe && recipe.steps.length > 0 && !countedRef.current) {
      countedRef.current = true;
      repo.incrementUsage(recipe.id).catch(() => {
        // não bloquear o preparo se a contagem falhar
      });
    }
  }, [recipe]);

  // Para a fala ao desmontar (rede de segurança) e limpa timer de pausa pendente.
  useEffect(() => {
    return () => {
      clearPauseTimer();
      Speech.stop();
    };
  }, [clearPauseTimer]);

  // A tela é um fullScreenModal e pode permanecer montada ao navegar.
  // Ao perder o foco, interrompe a narração, limpa o timer de pausa e pausa o estado.
  useFocusEffect(
    useCallback(() => {
      return () => {
        clearPauseTimer();
        Speech.stop();
        setPlaying(false);
      };
    }, [clearPauseTimer]),
  );

  // Fonte única da fala: enquanto `playing`, fala o passo atual e, ao terminar,
  // aguarda a pausa configurada (`stepPause`) e então avança o índice. Reage a
  // [index, playing, speed, stepPause], então mudar a velocidade ou a pausa
  // durante a narração reinicia a fala do passo atual automaticamente.
  useEffect(() => {
    if (!playing) return;
    // Concluiu: para a fala. A tela de conclusão é decidida no render via `isDone`.
    if (index >= total) {
      setPlaying(false);
      return;
    }

    let cancelled = false;
    // rate: o expo-speech aceita ~0.1–2.0 de forma confiável. Clamp superior em 2.0.
    const rate = Math.min(speed, 2);
    // Qualquer reentrada do efeito (troca de passo/velocidade/pausa) limpa um
    // timer de pausa pendente antes de recomeçar — evita avanço indevido.
    clearPauseTimer();
    Speech.stop();
    Speech.speak(segments[index].text, {
      language: 'pt-BR',
      rate,
      onDone: () => {
        // Ignora callbacks de uma fala já cancelada (mudança de passo/velocidade).
        if (cancelled) return;
        const advance = () => {
          pauseTimerRef.current = null;
          setIndex((i) => i + 1);
        };
        if (stepPause > 0) {
          // Aguarda a pausa entre passos antes de avançar/falar o próximo.
          pauseTimerRef.current = setTimeout(advance, stepPause);
        } else {
          advance();
        }
      },
      onError: () => {
        if (cancelled) return;
        setTtsAvailable(false);
      },
    });

    return () => {
      cancelled = true;
      // Cancela fala e qualquer pausa pendente ao trocar passo/velocidade/pausa,
      // pausar, perder foco ou desmontar — sem timers vazados nem avanço indevido.
      clearPauseTimer();
      Speech.stop();
    };
  }, [index, playing, speed, stepPause, segments, total, clearPauseTimer]);

  const togglePlay = () => {
    clearPauseTimer();
    if (playing) {
      setPlaying(false);
    } else {
      // Recomeça do início se a narração já havia terminado.
      if (index >= total) setIndex(0);
      setPlaying(true);
    }
  };

  const goNext = () => {
    clearPauseTimer();
    setIndex((i) => Math.min(i + 1, total - 1));
  };

  const goPrev = () => {
    clearPauseTimer();
    setIndex((i) => Math.max(i - 1, 0));
  };

  const onRate = async (rating: RecipeRating) => {
    if (!recipe) return;
    await repo.setRating(recipe.id, rating);
    reload();
  };

  const onToggleFavorite = async () => {
    if (!recipe) return;
    await repo.toggleFavorite(recipe.id);
    reload();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Preparando leitura…</Text>
      </View>
    );
  }

  if (error || !recipe) {
    return <ErrorState title="Não foi possível abrir o preparo." onRetry={reload} />;
  }

  const swatch = swatchForColor(recipe.color);

  if (recipe.steps.length === 0) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="📝"
          title="Esta receita não tem passos para narrar"
          subtitle="Adicione passos na edição para usar o modo preparo."
          actionLabel="Voltar"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  // Tela de conclusão — decidida no render via `isDone`, antes de tocar em
  // `segments[index]`, então nunca acessamos um segmento indefinido.
  if (isDone) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}>
        <StatusBar style="dark" />
        <View style={styles.finishWrap}>
          <Text style={styles.finishIcon}>🎉</Text>
          <Text style={styles.finishTitle}>Receita preparada!</Text>
          <Text style={styles.muted}>Que tal avaliar?</Text>
          <RatingButtons
            rating={recipe.rating}
            onRate={onRate}
            isFavorite={recipe.isFavorite}
            onToggleFavorite={onToggleFavorite}
          />
          <Button label="Concluir" size="lg" tintColor={swatch.ink} onTintColor={swatch.onInk} onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  const current = segments[index];
  const progress = total > 0 ? (index + 1) / total : 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <StatusBar style="dark" />

      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Sair do modo preparo" hitSlop={10}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
        <Text style={styles.counter}>{`Passo ${index + 1} de ${total}`}</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Barra de progresso */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: swatch.ink }]} />
      </View>

      {!ttsAvailable ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>Narração indisponível — siga pelos passos na tela.</Text>
        </View>
      ) : null}

      {/* Passo atual grande */}
      <View style={styles.stepArea}>
        <Text style={[styles.kicker, { color: swatch.ink }]}>{current.label}</Text>
        <Text style={styles.stepText} accessibilityLiveRegion="polite">
          {current.text}
        </Text>
      </View>

      {/* Velocidade */}
      <View style={styles.controlRow}>
        <Text style={styles.muted}>Velocidade</Text>
        <View style={styles.controlRowField}>
          <SpeedSelector value={speed} onChange={setSpeed} />
        </View>
      </View>

      {/* Pausa entre passos */}
      <View style={styles.controlRow}>
        <Text style={styles.muted}>Pausa entre passos</Text>
        <View style={styles.controlRowField}>
          <StepPauseSelector value={stepPause} onChange={setStepPause} />
        </View>
      </View>

      {/* Controles */}
      <View style={[styles.controls, { paddingBottom: insets.bottom + spacing.md }]}>
        <ControlButton label="Anterior" icon="⏮" onPress={goPrev} disabled={index === 0} />
        <ControlButton
          label={playing ? 'Pausar' : 'Tocar'}
          icon={playing ? '⏸' : '▶️'}
          onPress={togglePlay}
          primary
          tint={swatch.ink}
          onTint={swatch.onInk}
        />
        <ControlButton label="Próximo" icon="⏭" onPress={goNext} disabled={index >= total - 1} />
      </View>
    </View>
  );
}

interface ControlButtonProps {
  label: string;
  icon: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  tint?: string;
  onTint?: string;
}

function ControlButton({ label, icon, onPress, disabled, primary, tint, onTint }: ControlButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.control,
        primary && styles.controlPrimary,
        primary && tint ? { backgroundColor: tint } : null,
        disabled && styles.controlDisabled,
      ]}
    >
      <Text style={[styles.controlIcon, primary ? { color: onTint ?? colors.primaryText } : null]}>{icon}</Text>
      <Text style={[styles.controlLabel, primary ? { color: onTint ?? colors.primaryText } : null]}>{label}</Text>
    </Pressable>
  );
}

interface StepPauseSelectorProps {
  value: StepPause;
  onChange: (value: StepPause) => void;
}

/** Seletor segmentado de pausa entre passos, rolável horizontalmente. */
function StepPauseSelector({ value, onChange }: StepPauseSelectorProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.pauseGroup}
      accessibilityRole="radiogroup"
      accessibilityLabel="Pausa entre passos"
    >
      {STEP_PAUSE_OPTIONS.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={opt.label}
            style={[styles.pauseSegment, selected && styles.pauseSegmentSelected]}
          >
            <Text style={[styles.pauseLabel, selected && styles.pauseLabelSelected]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Constrói os segmentos de narração: ingredientes (opcional) + passos. */
function buildSegments(
  ingredients: { name: string; quantity?: string }[],
  steps: string[],
): { label: string; text: string }[] {
  const segs: { label: string; text: string }[] = [];
  if (ingredients.length > 0) {
    segs.push({
      label: 'Ingredientes',
      text: `Ingredientes: ${ingredientsToShoppingList(ingredients).replace(/^- /gm, '').replace(/\n/g, ', ')}`,
    });
  }
  steps.forEach((s, i) => segs.push({ label: `Passo ${i + 1}`, text: s }));
  return segs;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.background },
  muted: { ...typography.body, color: colors.textMuted },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { fontSize: 22, color: colors.text },
  counter: { ...typography.subtitle, color: colors.text },
  progressTrack: { height: 8, backgroundColor: colors.neutral100, borderRadius: radius.pill, marginTop: spacing.md, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: radius.pill },
  banner: { backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.md },
  bannerText: { ...typography.body, color: colors.warning, textAlign: 'center' },
  stepArea: { flex: 1, justifyContent: 'center', gap: spacing.md },
  kicker: { ...typography.title, fontWeight: '700' },
  stepText: { ...typography.hero, color: colors.text },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.md },
  controlRowField: { flexShrink: 1 },
  pauseGroup: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  pauseSegment: {
    minHeight: a11y.minTouchTarget - 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseSegmentSelected: { backgroundColor: colors.primary },
  pauseLabel: { ...typography.bodyBold, color: colors.textMuted },
  pauseLabelSelected: { color: colors.primaryText },
  controls: { flexDirection: 'row', gap: spacing.md, alignItems: 'stretch' },
  control: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  controlPrimary: { flex: 1.4, borderColor: 'transparent' },
  controlDisabled: { opacity: 0.4 },
  controlIcon: { fontSize: 24, color: colors.text },
  controlLabel: { ...typography.caption, fontWeight: '600', color: colors.text },
  finishWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  finishIcon: { fontSize: 64 },
  finishTitle: { ...typography.display, color: colors.text },
});
