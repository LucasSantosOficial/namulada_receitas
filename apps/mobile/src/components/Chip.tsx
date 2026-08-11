/**
 * Pílula reutilizável (filtros, meta do card, categoria).
 * Selecionado: fundo wash/primarySoft, texto ink/primary, borda forte.
 * Pode ser apenas informativo (sem `onPress`) ou selecionável.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';

type Tone = 'neutral' | 'brand';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  tone?: Tone;
  /** Cor de acento opcional (ex.: `swatch.ink`); usa `wash` quando selecionado. */
  tintInk?: string;
  tintWash?: string;
}

export function Chip({ label, selected, onPress, icon, tone = 'brand', tintInk, tintWash }: ChipProps) {
  const sel = !!selected;
  const palette = resolve(sel, tone, tintInk, tintWash);

  const content = (
    <View style={styles.row}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );

  if (!onPress) {
    return (
      <View style={[styles.base, { backgroundColor: palette.bg, borderColor: palette.border }]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: sel }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        styles.pressable,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: pressed ? 0.9 : 1 },
      ]}
    >
      {content}
    </Pressable>
  );
}

function resolve(selected: boolean, tone: Tone, tintInk?: string, tintWash?: string) {
  if (selected) {
    if (tintInk) {
      return { bg: tintWash ?? colors.primarySoft, text: tintInk, border: colors.borderStrong };
    }
    if (tone === 'neutral') {
      return { bg: colors.neutral100, text: colors.text, border: colors.borderStrong };
    }
    return { bg: colors.primarySoft, text: colors.primary, border: colors.borderStrong };
  }
  return { bg: colors.surface, text: colors.textMuted, border: colors.border };
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
  },
  pressable: { minHeight: 36 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  icon: { alignItems: 'center', justifyContent: 'center' },
  label: { ...typography.caption, fontWeight: '600' },
});

export const minChipTouch = a11y.minTouchTarget;
