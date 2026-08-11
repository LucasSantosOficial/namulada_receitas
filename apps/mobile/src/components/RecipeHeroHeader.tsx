/**
 * Header (hero) do detalhe da receita (design v2, seção 7.1):
 *  - fundo com gradiente de tema simulado `wash → washDeep` (sem
 *    expo-linear-gradient: camada de `washDeep` sobreposta ao `wash`);
 *  - imagem da receita (foto/IA) OU placeholder tingido com emoji da categoria;
 *  - ícone-fantasma grande da categoria ao fundo (ink @ iconGhostOpacity).
 */
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ResolvedSwatch } from '@/theme/swatches';
import { ghostTint } from '@/theme/swatches';
import { spacing } from '@/theme/tokens';
import { resolveCategoryVisual } from '@/lib/category';

interface RecipeHeroHeaderProps {
  swatch: ResolvedSwatch;
  category: string;
  imageUri?: string;
  /** Conteúdo opcional sobreposto (ex.: botão de gerar imagem no placeholder). */
  children?: React.ReactNode;
}

export function RecipeHeroHeader({ swatch, category, imageUri, children }: RecipeHeroHeaderProps) {
  const visual = resolveCategoryVisual(category);

  if (imageUri) {
    return <Image source={{ uri: imageUri }} style={styles.hero} resizeMode="cover" />;
  }

  return (
    <View style={[styles.placeholder, { backgroundColor: swatch.wash }]}>
      {/* Camada do final do gradiente (washDeep) na metade inferior. */}
      <View style={[styles.gradientBottom, { backgroundColor: swatch.washDeep }]} pointerEvents="none" />
      {/* Ícone-fantasma grande da categoria ao fundo. */}
      <Text style={[styles.ghost, { color: ghostTint(swatch) }]} pointerEvents="none" accessibilityElementsHidden>
        {visual.emoji}
      </Text>
      <Text style={styles.emoji} accessibilityElementsHidden>
        {visual.emoji}
      </Text>
      {children ? <View style={styles.children}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: 220 },
  placeholder: {
    width: '100%',
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    overflow: 'hidden',
  },
  gradientBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
    opacity: 0.75,
  },
  ghost: { position: 'absolute', fontSize: 180, opacity: 0.4 },
  emoji: { fontSize: 64 },
  children: { width: '80%' },
});
