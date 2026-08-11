/**
 * Cartão da lista de receitas (design v2 — tinta do tema em todas as superfícies):
 *  - fundo do card levemente tingido (`cardTint`) + borda esquerda de acento (ink);
 *  - thumb (foto/imagem IA) ou placeholder ilustrado: fundo `wash` + emoji da
 *    categoria + ícone-fantasma do swatch ao fundo;
 *  - `CategoryChip` colorido (cor da categoria, independente do swatch);
 *  - selo de favorito (botão separado, alvo ≥ 48px);
 *  - `UsageBadge` ("🔥 usei Nx") e `RatingBadge` (like/deslike) quando houver;
 *  - tempo/porções em meta compacta com ícone na tinta do tema.
 */
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Recipe } from '@namulada/shared';
import { colors, spacing, radius, typography, elevation, a11y } from '@/theme/tokens';
import { swatchForColor, cardTint, dividerTint, ghostTint } from '@/theme/swatches';
import { resolveCategoryVisual, categoryLabel } from '@/lib/category';
import { CategoryChip } from './CategoryChip';
import { UsageBadge, RatingBadge } from './Badges';

interface RecipeCardProps {
  recipe: Recipe;
  onPress: () => void;
  onToggleFavorite: () => void;
}

export function RecipeCard({ recipe, onPress, onToggleFavorite }: RecipeCardProps) {
  const swatch = swatchForColor(recipe.color);
  const thumbUri = recipe.photoUri ?? recipe.generatedImageUri;
  const visual = resolveCategoryVisual(recipe.category);
  const bg = cardTint(swatch);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Receita ${recipe.title}, ${categoryLabel(recipe.category)}, preparada ${recipe.usageCount} vezes`}
      style={({ pressed }) => [styles.card, { backgroundColor: bg, opacity: pressed ? 0.96 : 1 }]}
    >
      <View style={[styles.stripe, { backgroundColor: swatch.ink }]} />
      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={[styles.thumb, { backgroundColor: swatch.wash, borderColor: dividerTint(swatch) }]}>
            {thumbUri ? (
              <Image source={{ uri: thumbUri }} style={styles.thumbImg} resizeMode="cover" />
            ) : (
              <>
                <Text style={[styles.thumbGhost, { color: ghostTint(swatch) }]} accessibilityElementsHidden>
                  {visual.emoji}
                </Text>
                <Text style={styles.thumbIcon} accessibilityElementsHidden>
                  {visual.emoji}
                </Text>
              </>
            )}
          </View>

          <View style={styles.titleCol}>
            <Text style={styles.title} numberOfLines={2}>
              {recipe.title}
            </Text>
            <View style={styles.chipRow}>
              <CategoryChip category={recipe.category} selected />
            </View>
          </View>

          <Pressable
            onPress={onToggleFavorite}
            accessibilityRole="button"
            accessibilityState={{ selected: recipe.isFavorite }}
            accessibilityLabel={recipe.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            style={styles.fav}
            hitSlop={10}
          >
            <Text style={styles.favIcon}>{recipe.isFavorite ? '❤️' : '🤍'}</Text>
          </Pressable>
        </View>

        <View style={styles.metaRow}>
          {recipe.prepTimeMinutes ? (
            <View style={styles.meta}>
              <Text style={[styles.metaIcon, { color: swatch.ink }]} accessibilityElementsHidden>
                ⏱
              </Text>
              <Text style={styles.metaText}>{recipe.prepTimeMinutes} min</Text>
            </View>
          ) : null}
          {recipe.servings ? (
            <View style={styles.meta}>
              <Text style={[styles.metaIcon, { color: swatch.ink }]} accessibilityElementsHidden>
                🍽
              </Text>
              <Text style={styles.metaText}>{recipe.servings} porções</Text>
            </View>
          ) : null}
          <UsageBadge count={recipe.usageCount} tint={swatch.ink} />
          <RatingBadge rating={recipe.rating} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...elevation.card,
  },
  stripe: { width: 6 },
  body: { flex: 1, padding: spacing.md, gap: spacing.sm },
  topRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbGhost: { position: 'absolute', fontSize: 48, opacity: 0.5 },
  thumbIcon: { fontSize: 28 },
  titleCol: { flex: 1, gap: spacing.xs },
  title: { ...typography.subtitle, color: colors.text },
  chipRow: { flexDirection: 'row' },
  fav: {
    width: a11y.minTouchTarget,
    height: a11y.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favIcon: { fontSize: 22 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaIcon: { fontSize: 13 },
  metaText: { ...typography.caption, color: colors.textMuted, fontWeight: '600' },
});
