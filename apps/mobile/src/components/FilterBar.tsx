/**
 * Barra de filtros (design v2 — mais vida):
 *  - chips de categoria coloridos (`CategoryChip`): sugeridas mais usadas + as
 *    customizadas presentes no acervo; selecionado preenche com a cor da categoria;
 *  - chips de atributo: Favoritas (♥), Gostei (👍), Não gostei (👎);
 *  - botão "Ordenar" que alterna entre as 4 opções de `sortBy`;
 *  - quando há filtro/busca ativo: contador de resultados + "Limpar filtros".
 */
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RecipeFilter } from '@namulada/shared';
import { colors, spacing, radius, typography } from '@/theme/tokens';
import { Chip } from './Chip';
import { CategoryChip } from './CategoryChip';
import { Button } from './Button';
import { normalizeCategory } from '@/lib/category';

interface FilterBarProps {
  filter: RecipeFilter;
  onChange: (filter: RecipeFilter) => void;
  /** Categorias disponíveis para filtro (sugeridas + customizadas do acervo). */
  categories: readonly string[];
  /** Contagem de resultados atuais (mostrada quando há filtro/busca). */
  resultCount?: number;
  /** Há busca/filtro ativo? Controla o contador e o "Limpar". */
  hasActiveFilters?: boolean;
  /** Limpa todos os filtros e a busca. */
  onClear?: () => void;
}

const SORT_LABELS: Record<NonNullable<RecipeFilter['sortBy']>, string> = {
  recent: 'Mais recentes',
  mostUsed: 'Mais usadas',
  name: 'Nome A–Z',
  oldest: 'Mais antigas',
};

const SORT_ORDER: NonNullable<RecipeFilter['sortBy']>[] = ['recent', 'mostUsed', 'name', 'oldest'];

export function FilterBar({
  filter,
  onChange,
  categories,
  resultCount,
  hasActiveFilters,
  onClear,
}: FilterBarProps) {
  const sort = filter.sortBy ?? 'recent';
  const selectedCat = filter.category ? normalizeCategory(filter.category) : undefined;

  const cycleSort = () => {
    const idx = SORT_ORDER.indexOf(sort);
    const next = SORT_ORDER[(idx + 1) % SORT_ORDER.length];
    onChange({ ...filter, sortBy: next });
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {categories.map((cat) => {
          const key = normalizeCategory(cat);
          return (
            <CategoryChip
              key={key}
              category={cat}
              selected={selectedCat === key}
              onPress={() => onChange({ ...filter, category: selectedCat === key ? undefined : key })}
            />
          );
        })}
        <Chip
          label="Favoritas"
          icon={<Text>❤️</Text>}
          selected={!!filter.onlyFavorites}
          onPress={() => onChange({ ...filter, onlyFavorites: !filter.onlyFavorites })}
        />
        <Chip
          label="Gostei"
          icon={<Text>👍</Text>}
          selected={filter.rating === 'like'}
          onPress={() => onChange({ ...filter, rating: filter.rating === 'like' ? null : 'like' })}
        />
        <Chip
          label="Não gostei"
          icon={<Text>👎</Text>}
          selected={filter.rating === 'dislike'}
          onPress={() => onChange({ ...filter, rating: filter.rating === 'dislike' ? null : 'dislike' })}
        />
      </ScrollView>

      <View style={styles.bottomRow}>
        <Button
          label={`Ordenar: ${SORT_LABELS[sort]}`}
          variant="ghost"
          size="md"
          onPress={cycleSort}
          icon={<Text>↕️</Text>}
          accessibilityHint="Alterna a ordenação da lista"
        />
        {hasActiveFilters ? (
          <View style={styles.activeRow}>
            {typeof resultCount === 'number' ? (
              <Text style={styles.count}>
                {resultCount} {resultCount === 1 ? 'resultado' : 'resultados'}
              </Text>
            ) : null}
            {onClear ? (
              <Button label="Limpar filtros" variant="ghost" size="md" onPress={onClear} icon={<Text>✕</Text>} />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: spacing.xs, paddingRight: spacing.md },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  count: { ...typography.caption, color: colors.textMuted, fontWeight: '600' },
});
