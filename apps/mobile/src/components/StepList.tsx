/**
 * Passos numerados (número em círculo `swatch.ink`), texto `bodyLg`.
 */
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, radius, typography } from '@/theme/tokens';

interface StepListProps {
  steps: string[];
  /** Cor de acento do tema (ex.: swatch.ink). */
  tint?: string;
  onInk?: string;
  /** Cor do cabeçalho de seção (ex.: swatch.ink). Default: `colors.text`. */
  headingColor?: string;
}

export function StepList({
  steps,
  tint = colors.primary,
  onInk = colors.primaryText,
  headingColor = colors.text,
}: StepListProps) {
  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: headingColor }]}>Modo de preparo</Text>
      {steps.length === 0 ? (
        <Text style={styles.empty}>Esta receita ainda não tem passos.</Text>
      ) : (
        steps.map((step, idx) => (
          <View key={idx} style={styles.row}>
            <View style={[styles.badge, { backgroundColor: tint }]}>
              <Text style={[styles.badgeText, { color: onInk }]}>{idx + 1}</Text>
            </View>
            <Text style={styles.text}>{step}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  heading: { ...typography.title, color: colors.text, marginBottom: spacing.xs },
  empty: { ...typography.body, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.xs },
  badge: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  badgeText: { ...typography.bodyBold },
  text: { ...typography.bodyLg, color: colors.text, flex: 1 },
});
