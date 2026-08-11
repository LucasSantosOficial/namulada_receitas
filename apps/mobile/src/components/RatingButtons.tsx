/**
 * Like / deslike + atalho de favorito. Estado ativo preenchido na cor
 * respectiva; inativo só contorno. Cor nunca é o único indicador (emoji + label).
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RecipeRating } from '@namulada/shared';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';

interface RatingButtonsProps {
  rating: RecipeRating;
  onRate: (rating: RecipeRating) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export function RatingButtons({ rating, onRate, isFavorite, onToggleFavorite }: RatingButtonsProps) {
  return (
    <View style={styles.row}>
      <RatePill
        active={rating === 'like'}
        activeColor={colors.like}
        icon="👍"
        label="Gostei"
        onPress={() => onRate(rating === 'like' ? null : 'like')}
      />
      <RatePill
        active={rating === 'dislike'}
        activeColor={colors.dislike}
        icon="👎"
        label="Não gostei"
        onPress={() => onRate(rating === 'dislike' ? null : 'dislike')}
      />
      <RatePill
        active={isFavorite}
        activeColor={colors.favorite}
        icon={isFavorite ? '❤️' : '🤍'}
        label="Favoritar"
        onPress={onToggleFavorite}
      />
    </View>
  );
}

interface RatePillProps {
  active: boolean;
  activeColor: string;
  icon: string;
  label: string;
  onPress: () => void;
}

function RatePill({ active, activeColor, icon, label, onPress }: RatePillProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: active ? activeColor : colors.border,
          backgroundColor: active ? colors.surface : colors.surface,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
      hitSlop={6}
    >
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.label, { color: active ? activeColor : colors.textMuted }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    flex: 1,
    minHeight: a11y.minTouchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: 2,
  },
  icon: { fontSize: 20 },
  label: { ...typography.caption, fontWeight: '600' },
});
