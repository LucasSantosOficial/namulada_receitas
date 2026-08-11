import { useState } from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, typography } from '@/theme/tokens';
import { ToastProvider } from '@/components';
import { seedIfEmpty } from '@/db/recipesRepo';

/** Layout raiz: navegação em pilha (Expo Router) + áreas seguras + toasts. */
export default function RootLayout() {
  // Seed síncrono e transacional ANTES de montar a navegação, para que a Home
  // já leia as receitas de exemplo na 1ª renderização (lista não aparece vazia).
  // Roda uma única vez via inicializador de estado.
  const [seeded] = useState(() => {
    try {
      seedIfEmpty();
    } catch {
      // falha de seed não deve quebrar o app
    }
    return true;
  });

  if (!seeded) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ToastProvider>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerTitleStyle: { ...typography.subtitle, color: colors.text },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Na Mulada Receitas' }} />
          <Stack.Screen name="recipe/[id]/index" options={{ title: 'Receita' }} />
          <Stack.Screen
            name="recipe/[id]/prepare"
            options={{ title: 'Modo preparo', presentation: 'fullScreenModal', headerShown: false }}
          />
          <Stack.Screen
            name="create"
            options={{ title: 'Nova receita', presentation: 'modal' }}
          />
        </Stack>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
