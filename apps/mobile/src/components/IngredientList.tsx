/**
 * Lista de ingredientes com cabeçalho e botão "Copiar lista" (lista de compras).
 * O texto longo usa sempre `colors.text` (a tinta não colore corpo).
 */
import { StyleSheet, Text, View } from 'react-native';
import type { Ingredient } from '@namulada/shared';
import { colors, spacing, radius, typography } from '@/theme/tokens';
import { Button } from './Button';

interface IngredientListProps {
  ingredients: Ingredient[];
  /** Cor de acento do tema (ex.: swatch.ink) para o marcador. */
  tint?: string;
  /** Cor do cabeçalho de seção (ex.: swatch.ink). Default: `colors.text`. */
  headingColor?: string;
  onCopy?: () => void;
}

export function IngredientList({
  ingredients,
  tint = colors.primary,
  headingColor = colors.text,
  onCopy,
}: IngredientListProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: headingColor }]}>Ingredientes</Text>
        {onCopy ? (
          <Button label="Copiar lista" variant="ghost" size="md" onPress={onCopy} icon={<Text>🛒</Text>} />
        ) : null}
      </View>
      {ingredients.length === 0 ? (
        <Text style={styles.empty}>Esta receita ainda não tem ingredientes.</Text>
      ) : (
        ingredients.map((item, idx) => (
          <View key={`${item.name}-${idx}`} style={styles.row}>
            <View style={[styles.bullet, { backgroundColor: tint }]} />
            <Text style={styles.text}>
              {item.quantity ? <Text style={styles.qty}>{item.quantity} </Text> : null}
              {item.name}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

/** Gera o texto da lista de compras a partir dos ingredientes. */
export function ingredientsToShoppingList(ingredients: Ingredient[]): string {
  return ingredients
    .map((i) => (i.quantity ? `- ${i.quantity} ${i.name}` : `- ${i.name}`))
    .join('\n');
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { ...typography.title, color: colors.text },
  empty: { ...typography.body, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.xs },
  bullet: { width: 8, height: 8, borderRadius: radius.pill, marginTop: 9 },
  text: { ...typography.bodyLg, color: colors.text, flex: 1 },
  qty: { fontWeight: '700' },
});
