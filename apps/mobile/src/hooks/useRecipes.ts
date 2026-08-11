/**
 * Hooks de acesso a receitas. Encapsulam loading/erro e recarga ao focar a tela
 * (useFocusEffect) — assim, voltar do detalhe/edição reflete mudanças locais.
 */
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { Recipe, RecipeFilter } from '@namulada/shared';
import * as repo from '@/db/recipesRepo';

interface AsyncState<T> {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Lista de receitas conforme filtro; recarrega ao focar a tela. */
export function useRecipes(filter: RecipeFilter): AsyncState<Recipe[]> {
  const [data, setData] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    repo
      .list(filter)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar receitas.'))
      .finally(() => setLoading(false));
    // Serializa o filtro para dependência estável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filter)]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { data, loading, error, reload: load };
}

/** Categorias distintas presentes no acervo; recarrega ao focar a tela. */
export function useCategories(): AsyncState<string[]> {
  const [data, setData] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    repo
      .listCategories()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar categorias.'))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { data, loading, error, reload: load };
}

/** Uma receita por id; recarrega ao focar a tela. */
export function useRecipe(id: string | undefined): AsyncState<Recipe | null> {
  const [data, setData] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!id) {
      setError('Receita inválida.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    repo
      .getById(id)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar receita.'))
      .finally(() => setLoading(false));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { data, loading, error, reload: load };
}
