/**
 * Botão base de ação. Variantes primary/secondary/ghost/danger, estados
 * loading/disabled, ícone opcional. Altura mínima respeita `a11y.minTouchTarget`.
 */
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ReactNode } from 'react';
import { colors, spacing, radius, typography, a11y, opacity } from '@/theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  /** Sobrescreve a cor do fundo/borda (ex.: usar `swatch.ink`). */
  tintColor?: string;
  /** Cor do texto/spinner quando `tintColor` é fundo (ex.: `swatch.onInk`). */
  onTintColor?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  tintColor,
  onTintColor,
  style,
  accessibilityHint,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const palette = resolvePalette(variant, tintColor, onTintColor);

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.lg,
        {
          backgroundColor: isDisabled ? colors.disabledBg : palette.bg,
          borderColor: isDisabled ? colors.disabledBg : palette.border,
          opacity: pressed && !isDisabled ? opacity.pressed : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isDisabled ? colors.disabledText : palette.text} />
      ) : (
        <View style={styles.content}>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text
            style={[styles.label, { color: isDisabled ? colors.disabledText : palette.text }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function resolvePalette(variant: Variant, tintColor?: string, onTintColor?: string) {
  if (tintColor) {
    // Tema da receita: fundo = ink, texto = onInk (branco AA).
    return { bg: tintColor, border: tintColor, text: onTintColor ?? colors.primaryText };
  }
  switch (variant) {
    case 'secondary':
      return { bg: 'transparent', border: colors.primary, text: colors.primary };
    case 'ghost':
      return { bg: 'transparent', border: 'transparent', text: colors.primary };
    case 'danger':
      return { bg: colors.danger, border: colors.danger, text: colors.onState };
    case 'primary':
    default:
      return { bg: colors.primary, border: colors.primary, text: colors.primaryText };
  }
}

const styles = StyleSheet.create({
  base: {
    minHeight: a11y.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lg: {
    minHeight: 56,
    borderRadius: radius.lg,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  icon: { alignItems: 'center', justifyContent: 'center' },
  label: { ...typography.bodyBold },
});
