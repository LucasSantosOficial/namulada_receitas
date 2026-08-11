/**
 * Selos compactos do RecipeCard:
 *  - `UsageBadge`: "🔥 usei {n}x" (ícone chama na tinta do tema).
 *  - `RatingBadge`: selo like/deslike (distinto do interativo `RatingButtons`).
 * Cor nunca é o único indicador — sempre emoji + texto.
 */
import { StyleSheet, Text, View } from 'react-native';
import type { RecipeRating } from '@namulada/shared';
import { colors, spacing, typography } from '@/theme/tokens';

interface UsageBadgeProps {
  count: number;
  /** Tinta do ícone (ex.: `swatch.ink`). */
  tint?: string;
}

export function UsageBadge({ count, tint = colors.textMuted }: UsageBadgeProps) {
  if (count <= 0) return null;
  return (
    <View style={styles.row} accessibilityLabel={`Preparada ${count} vezes`}>
      <Text style={[styles.icon, { color: tint }]} accessibilityElementsHidden>
        🔥
      </Text>
      <Text style={styles.text}>usei {count}x</Text>
    </View>
  );
}

interface RatingBadgeProps {
  rating: RecipeRating;
}

export function RatingBadge({ rating }: RatingBadgeProps) {
  if (rating !== 'like' && rating !== 'dislike') return null;
  const isLike = rating === 'like';
  return (
    <View style={styles.row} accessibilityLabel={isLike ? 'Gostei' : 'Não gostei'}>
      <Text style={styles.icon} accessibilityElementsHidden>
        {isLike ? '👍' : '👎'}
      </Text>
      <Text style={[styles.text, { color: isLike ? colors.like : colors.dislike }]}>
        {isLike ? 'Gostei' : 'Não gostei'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  icon: { fontSize: 13 },
  text: { ...typography.caption, color: colors.textMuted, fontWeight: '600' },
});
