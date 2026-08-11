/**
 * Campo de categoria com autocomplete das sugeridas + texto livre.
 * Substitui o seletor fechado em Criar/Editar: o usuário pode digitar a própria
 * categoria (ex.: "vegano", "low carb"). Mostra preview do `CategoryChip` resolvido
 * e uma lista de sugestões filtradas. Normalização (lowercase) fica no consumidor
 * ao salvar — aqui preservamos o texto digitado para o usuário ver.
 */
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, spacing, radius, typography, a11y } from '@/theme/tokens';
import { normalizeCategory } from '@/lib/category';
import { CategoryChip } from './CategoryChip';

interface CategoryInputProps {
  value: string;
  onChangeText: (text: string) => void;
  suggestions: readonly string[];
  placeholder?: string;
}

export function CategoryInput({
  value,
  onChangeText,
  suggestions,
  placeholder = 'Ex.: doce, vegano, low carb…',
}: CategoryInputProps) {
  const norm = normalizeCategory(value);

  // Sugestões que casam com o que está sendo digitado e ainda não foram escolhidas
  // exatamente. Quando vazio, mostra todas.
  const filtered = useMemo(() => {
    if (norm.length === 0) return suggestions;
    return suggestions.filter((s) => s.includes(norm) && s !== norm);
  }, [norm, suggestions]);

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        accessibilityLabel="Categoria da receita"
      />

      {/* Preview do chip resolvido enquanto digita */}
      {norm.length > 0 ? (
        <View style={styles.preview}>
          <Text style={styles.previewLabel}>Prévia:</Text>
          <CategoryChip category={value} selected />
        </View>
      ) : null}

      {/* Sugestões (chips tocáveis) */}
      {filtered.length > 0 ? (
        <View
          style={styles.suggestions}
          accessibilityRole="list"
          accessibilityLabel="Categorias sugeridas"
        >
          {filtered.map((s) => (
            <CategoryChip key={s} category={s} onPress={() => onChangeText(s)} />
          ))}
        </View>
      ) : null}

      {value.trim().length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Limpar categoria"
          hitSlop={8}
        >
          <Text style={styles.clear}>Limpar categoria</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: a11y.minTouchTarget,
    ...typography.body,
    color: colors.text,
  },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  previewLabel: { ...typography.caption, color: colors.textMuted },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  clear: { ...typography.caption, color: colors.primary, fontWeight: '600' },
});
