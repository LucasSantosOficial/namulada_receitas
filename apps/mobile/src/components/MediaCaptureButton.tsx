/**
 * Botão de captura assistida por IA com estados visuais.
 * Estados: idle | requesting | processing | success | error.
 * Cor nunca é o único indicador — sempre ícone + texto.
 */
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, radius, typography, a11y, opacity } from '@/theme/tokens';

export type CaptureState = 'idle' | 'requesting' | 'processing' | 'success' | 'error';

interface MediaCaptureButtonProps {
  icon: string;
  label: string;
  state: CaptureState;
  /** Rótulo durante `processing` (ex.: "Transcrevendo…"). */
  processingLabel?: string;
  errorMessage?: string;
  onPress: () => void;
}

export function MediaCaptureButton({
  icon,
  label,
  state,
  processingLabel = 'Processando…',
  errorMessage,
  onPress,
}: MediaCaptureButtonProps) {
  const busy = state === 'requesting' || state === 'processing';
  const text = stateText(state, label, processingLabel);
  const border = state === 'error' ? colors.danger : state === 'success' ? colors.success : colors.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ busy }}
      style={({ pressed }) => [
        styles.button,
        { borderColor: border, opacity: pressed && !busy ? opacity.pressed : 1 },
      ]}
    >
      <View style={styles.row}>
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text style={styles.icon}>{stateIcon(state, icon)}</Text>
        )}
        <Text style={[styles.label, { color: state === 'error' ? colors.danger : colors.primary }]} numberOfLines={1}>
          {text}
        </Text>
      </View>
      {state === 'error' && errorMessage ? (
        <Text style={styles.errorMsg} numberOfLines={3}>
          {errorMessage}
        </Text>
      ) : null}
    </Pressable>
  );
}

function stateText(state: CaptureState, label: string, processingLabel: string): string {
  switch (state) {
    case 'requesting':
      return 'Permitindo…';
    case 'processing':
      return processingLabel;
    case 'success':
      return 'Pronto!';
    case 'error':
      return 'Tentar de novo';
    default:
      return label;
  }
}

function stateIcon(state: CaptureState, icon: string): string {
  if (state === 'success') return '✓';
  if (state === 'error') return '⚠️';
  return icon;
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    minHeight: a11y.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  icon: { fontSize: 18 },
  label: { ...typography.caption, fontWeight: '600' },
  errorMsg: { ...typography.caption, color: colors.danger, marginTop: spacing.xs, textAlign: 'center' },
});
