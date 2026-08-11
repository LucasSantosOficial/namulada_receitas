/**
 * Seleção do tema da receita: 15 círculos (recipeSwatches), cada um pintado com
 * `ink`. Selecionado tem anel de foco + check (cor nunca é o único indicador).
 *
 * O valor trafega como `color` (hex = `swatch.ink`), para casar com `Recipe.color`.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { recipeSwatches, defaultSwatch } from '@/theme/swatches';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';

interface ColorPickerProps {
  /** Hex selecionado (= swatch.ink). Default = terracota. */
  value?: string;
  onChange: (colorHex: string) => void;
}

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  const selected = value ?? defaultSwatch.ink;

  return (
    <View
      style={styles.grid}
      accessibilityRole="radiogroup"
      accessibilityLabel="Cor da receita"
    >
      {recipeSwatches.map((swatch) => {
        const isSelected = swatch.ink.toLowerCase() === selected.toLowerCase();
        return (
          <Pressable
            key={swatch.id}
            onPress={() => onChange(swatch.ink)}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={swatch.name}
            style={styles.cell}
            hitSlop={4}
          >
            <View
              style={[
                styles.ring,
                isSelected && { borderColor: a11y.focusRingColor, borderWidth: a11y.focusRingWidth + 1 },
              ]}
            >
              <View style={[styles.circle, { backgroundColor: swatch.ink }]}>
                {isSelected ? <Text style={[styles.check, { color: swatch.onInk }]}>✓</Text> : null}
              </View>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {swatch.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { width: 64, alignItems: 'center', gap: spacing.xs },
  ring: {
    width: a11y.minTouchTarget + 4,
    height: a11y.minTouchTarget + 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: a11y.minTouchTarget - 8,
    height: a11y.minTouchTarget - 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: { fontSize: 18, fontWeight: '700' },
  name: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
