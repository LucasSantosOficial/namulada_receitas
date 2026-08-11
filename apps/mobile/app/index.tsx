import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { RecipeFilter } from '@namulada/shared';
import { colors, spacing } from '@/theme/tokens';
import { useRecipes, useCategories } from '@/hooks/useRecipes';
import { CATEGORIES, normalizeCategory } from '@/lib/category';
import * as repo from '@/db/recipesRepo';
import {
  RecipeCard,
  SearchInput,
  FilterBar,
  ThemedHeader,
  FAB,
  EmptyState,
  ErrorState,
  useToast,
  RecipeCardSkeletonList,
} from '@/components';

/**
 * Tela 1 — Lista de receitas.
 * Header temático (saudação/contador/busca/filtros); cards com tinta do tema,
 * favorito, avaliação e uso; FAB criar. Estados: loading, erro, vazio.
 */
export default function HomeScreen() {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RecipeFilter>({ sortBy: 'recent' });

  const effectiveFilter = useMemo<RecipeFilter>(
    () => ({ ...filter, search: search.trim() || undefined }),
    [filter, search],
  );

  const { data: recipes, loading, error, reload } = useRecipes(effectiveFilter);
  const { data: existingCategories } = useCategories();

  // Categorias para os chips: sugeridas + customizadas presentes, sem duplicar.
  const categories = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of [...CATEGORIES, ...existingCategories]) {
      const key = normalizeCategory(c);
      if (key.length > 0 && !seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
    return out;
  }, [existingCategories]);

  const hasActiveFilters =
    !!search.trim() || !!filter.category || !!filter.onlyFavorites || !!filter.rating;

  const clearFilters = () => {
    setSearch('');
    setFilter({ sortBy: 'recent' });
  };

  const handleToggleFavorite = async (id: string) => {
    try {
      await repo.toggleFavorite(id);
      reload();
    } catch {
      toast.show('Não foi possível atualizar o favorito.');
    }
  };

  const header = (
    <ThemedHeader recipeCount={recipes.length}>
      <SearchInput value={search} onChangeText={setSearch} />
      <FilterBar
        filter={filter}
        onChange={setFilter}
        categories={categories}
        resultCount={recipes.length}
        hasActiveFilters={hasActiveFilters}
        onClear={clearFilters}
      />
    </ThemedHeader>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        {header}
        <View style={styles.skeletonPad}>
          <RecipeCardSkeletonList count={5} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        {header}
        <ErrorState
          title="Não foi possível carregar as receitas."
          message={error}
          onRetry={reload}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <RecipeCard
            recipe={item}
            onPress={() => router.push(`/recipe/${item.id}`)}
            onToggleFavorite={() => handleToggleFavorite(item.id)}
          />
        )}
        ListEmptyComponent={
          hasActiveFilters ? (
            <EmptyState
              icon="🔎"
              title="Nada encontrado para esses filtros"
              subtitle="Tente outra busca ou limpe os filtros."
              actionLabel="Limpar filtros"
              onAction={clearFilters}
            />
          ) : (
            <EmptyState
              icon="🍳"
              title="Sua mulada tá vazia"
              subtitle="Crie a primeira receita e comece a cozinhar."
              actionLabel="Criar receita"
              onAction={() => router.push('/create')}
            />
          )
        }
      />
      <FAB onPress={() => router.push('/create')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  skeletonPad: { paddingTop: spacing.md },
  listContent: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xxl + spacing.xxl, flexGrow: 1 },
});
