/**
 * Campo de busca com lupa e botão limpar. Debounce fica a cargo do consumidor.
 */
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';

interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onClear?: () => void;
  placeholder?: string;
}

export function SearchInput({
  value,
  onChangeText,
  onClear,
  placeholder = 'Buscar receitas e ingredientes',
}: SearchInputProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.glyph} accessibilityElementsHidden>
        🔍
      </Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        returnKeyType="search"
        accessibilityLabel="Campo de busca"
        clearButtonMode="never"
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => {
            onChangeText('');
            onClear?.();
          }}
          accessibilityRole="button"
          accessibilityLabel="Limpar busca"
          style={styles.clear}
          hitSlop={8}
        >
          <Text style={styles.clearGlyph}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: a11y.minTouchTarget,
    gap: spacing.sm,
  },
  glyph: { fontSize: 16 },
  input: { flex: 1, ...typography.body, color: colors.text, paddingVertical: spacing.sm },
  clear: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  clearGlyph: { color: colors.textMuted, fontSize: 16 },
});
