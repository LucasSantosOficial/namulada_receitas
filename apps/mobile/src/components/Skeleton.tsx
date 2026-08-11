/**
 * Skeletons de carregamento (shimmer simples entre neutral100→neutral200).
 * Inclui um placeholder de card e uma lista deles para a Home.
 */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, spacing, radius } from '@/theme/tokens';

interface SkeletonBlockProps {
  width?: DimensionValue;
  height?: number;
  rounded?: number;
}

export function SkeletonBlock({ width = '100%', height = 16, rounded = radius.sm }: SkeletonBlockProps) {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 700, useNativeDriver: false }),
        Animated.timing(shimmer, { toValue: 0, duration: 700, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const backgroundColor = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.neutral100, colors.neutral200],
  });

  return <Animated.View style={{ width, height, borderRadius: rounded, backgroundColor }} />;
}

export function RecipeCardSkeleton() {
  return (
    <View style={styles.card}>
      <SkeletonBlock width={56} height={56} rounded={radius.md} />
      <View style={styles.col}>
        <SkeletonBlock width="70%" height={18} />
        <SkeletonBlock width="40%" height={12} />
        <SkeletonBlock width="55%" height={12} />
      </View>
    </View>
  );
}

export function RecipeCardSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, i) => (
        <RecipeCardSkeleton key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.md, gap: spacing.md },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  col: { flex: 1, gap: spacing.sm, justifyContent: 'center' },
});
