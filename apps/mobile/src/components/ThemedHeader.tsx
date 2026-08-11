/**
 * Cabeçalho da home com cara de app de cozinha (design v2, seção 7.3):
 *  - fundo quente (gradiente simulado por camadas creme→laranja-suave), cantos
 *    inferiores arredondados e elevação;
 *  - saudação dependente da hora;
 *  - título em fonte display ("Na Mulada 🍳");
 *  - contador de receitas;
 *  - children (busca + filtros) logo abaixo.
 *
 * Sem expo-linear-gradient (não instalado): o degradê é simulado com uma camada
 * de cor por cima do fundo base, ambas vindas de `gradient.homeHeader` (tokens).
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius, typography, elevation, gradient } from '@/theme/tokens';

interface ThemedHeaderProps {
  recipeCount: number;
  children?: ReactNode;
}

/** Saudação conforme a hora local. */
function greetingForNow(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Bom dia, chef!';
  if (h < 18) return 'Boa tarde, chef!';
  return 'Boa noite, chef!';
}

export function ThemedHeader({ recipeCount, children }: ThemedHeaderProps) {
  const insets = useSafeAreaInsets();
  const greeting = greetingForNow();
  const [baseColor, sheenColor] = gradient.homeHeader.colors;

  const countLabel =
    recipeCount === 0
      ? 'Nenhuma receita ainda'
      : `${recipeCount} ${recipeCount === 1 ? 'receita' : 'receitas'} na sua mulada`;

  return (
    <View style={[styles.wrapper, { backgroundColor: baseColor, paddingTop: insets.top + spacing.md }]}>
      {/* Camada de "sheen" simulando o final do gradiente (laranja-suave). */}
      <View style={[styles.sheen, { backgroundColor: sheenColor }]} pointerEvents="none" />
      {/* Utensílio-fantasma decorativo no canto. */}
      <Text style={styles.ghost} pointerEvents="none" accessibilityElementsHidden>
        🍴
      </Text>

      <View style={styles.content}>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.appTitle}>Na Mulada 🍳</Text>
        <Text style={styles.count}>{countLabel}</Text>
        {children ? <View style={styles.children}>{children}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  sheen: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '60%',
    opacity: 0.7,
  },
  ghost: {
    position: 'absolute',
    right: spacing.md,
    top: spacing.lg,
    fontSize: 64,
    opacity: 0.1,
  },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.xs },
  greeting: { ...typography.caption, color: colors.textMuted },
  appTitle: { ...typography.display, color: colors.text },
  count: { ...typography.caption, color: colors.textMuted },
  children: { gap: spacing.sm, marginTop: spacing.sm },
});
