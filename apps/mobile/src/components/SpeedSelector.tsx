/**
 * Seletor segmentado de velocidade do TTS (0.4x / 0.5x / 0.8x / 1x / 1.5x / 2x).
 * Selecionado em `primary`. Rolável horizontalmente para caber em telas estreitas.
 */
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';

export type TtsSpeed = 0.4 | 0.5 | 0.8 | 1 | 1.5 | 2;

const OPTIONS: TtsSpeed[] = [0.4, 0.5, 0.8, 1, 1.5, 2];

interface SpeedSelectorProps {
  value: TtsSpeed;
  onChange: (value: TtsSpeed) => void;
}

export function SpeedSelector({ value, onChange }: SpeedSelectorProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.group}
      accessibilityRole="radiogroup"
      accessibilityLabel="Velocidade da narração"
    >
      {OPTIONS.map((opt) => {
        const selected = opt === value;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(opt)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${opt} vezes`}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>{opt}x</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segment: {
    minHeight: a11y.minTouchTarget - 8,
    minWidth: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: { backgroundColor: colors.primary },
  label: { ...typography.bodyBold, color: colors.textMuted },
  labelSelected: { color: colors.primaryText },
});
