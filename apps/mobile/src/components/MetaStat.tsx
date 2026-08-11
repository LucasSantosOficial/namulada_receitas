/**
 * Bloco de métrica do detalhe (tempo, porções, "usei Nx").
 */
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, radius, typography } from '@/theme/tokens';

interface MetaStatProps {
  icon: string;
  value: string;
  label: string;
  /** Cor de acento (ex.: `swatch.ink`). */
  tint?: string;
}

export function MetaStat({ icon, value, label, tint = colors.textMuted }: MetaStatProps) {
  return (
    <View style={styles.container} accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.icon, { color: tint }]} accessibilityElementsHidden>
        {icon}
      </Text>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    gap: spacing.xs,
  },
  icon: { fontSize: 20 },
  value: { ...typography.subtitle, color: colors.text },
  label: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
