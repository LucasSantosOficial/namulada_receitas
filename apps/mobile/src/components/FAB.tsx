/**
 * Botão flutuante "+" (criar receita). Fundo primary, alvo 56px, elevação raised.
 */
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing, radius, elevation, opacity } from '@/theme/tokens';

interface FABProps {
  onPress: () => void;
  label?: string;
  icon?: string;
}

export function FAB({ onPress, label = 'Criar receita', icon = '＋' }: FABProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.fab, { opacity: pressed ? opacity.pressed : 1 }]}
    >
      <Text style={styles.icon}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.raised,
  },
  icon: { color: colors.primaryText, fontSize: 30, lineHeight: 34, fontWeight: '700' },
});
