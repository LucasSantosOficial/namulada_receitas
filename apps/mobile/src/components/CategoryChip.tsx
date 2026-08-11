/**
 * Chip de categoria (texto livre) com identidade visual: emoji + label + cor
 * resolvidos por `resolveCategoryVisual` (mapa das sugeridas + fallback por hash
 * para customizadas). Cor nunca é o único indicador — sempre emoji + texto.
 *
 * Selecionado: fundo `wash` + borda/texto `ink`. Não selecionado: contorno neutro.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, radius, typography } from '@/theme/tokens';
import { resolveCategoryVisual, categoryLabel } from '@/lib/category';

interface CategoryChipProps {
  category: string;
  selected?: boolean;
  onPress?: () => void;
  /** Rótulo customizado (default: capitaliza a categoria). */
  label?: string;
}

export function CategoryChip({ category, selected, onPress, label }: CategoryChipProps) {
  const visual = resolveCategoryVisual(category);
  const sel = !!selected;
  const text = label ?? categoryLabel(category);

  const bg = sel ? visual.wash : colors.surface;
  const border = sel ? visual.ink : colors.border;
  const fg = sel ? visual.ink : colors.textMuted;

  const content = (
    <View style={styles.row}>
      <Text style={styles.emoji} accessibilityElementsHidden>
        {visual.emoji}
      </Text>
      <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );

  if (!onPress) {
    return (
      <View style={[styles.base, { backgroundColor: bg, borderColor: border }]}>{content}</View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: sel }}
      accessibilityLabel={`Categoria ${text}`}
      style={({ pressed }) => [
        styles.base,
        styles.pressable,
        { backgroundColor: bg, borderColor: border, opacity: pressed ? 0.9 : 1 },
      ]}
    >
      {content}
    </Pressable>
  );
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
  emoji: { fontSize: 14 },
  label: { ...typography.caption, fontWeight: '600' },
});
