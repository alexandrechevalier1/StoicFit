import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { EmptyState, LinkRow, ScreenHeader } from '../components/ui';
import { listUnlinkedExercises } from '../domain/exerciseMatching';
import type { SeancesStackParamList } from '../navigation/RootNavigator';
import { useProgramStore } from '../store/programStore';
import { useThemeColors } from '../theme/useThemeColors';
import { SCREEN_PADDING, spacing, typography } from '../theme/tokens';
import { pluralize } from '../utils/confirm';

type Props = NativeStackScreenProps<SeancesStackParamList, 'UnlinkedExercises'>;

/** Exercices personnalisés ou non reconnus à la migration, à rattacher à la main. */
export default function UnlinkedExercisesScreen({ navigation }: Props) {
  const programs = useProgramStore((state) => state.programs);
  const setLogs = useProgramStore((state) => state.setLogs);
  const colors = useThemeColors();
  const unlinked = useMemo(() => listUnlinkedExercises(programs, setLogs), [programs, setLogs]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Exercices sans fiche" onBack={() => navigation.goBack()} />
      <FlatList
        data={unlinked}
        keyExtractor={(item) => item.name}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          unlinked.length > 0 ? (
            <Text style={[typography.caption, { color: colors.subtleText }]}>
              Choisis la fiche qui correspond. Le nom et les séries enregistrées ne changent pas.
            </Text>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState icon="checkmark-circle-outline" title="Tout est associé" message="Chaque exercice a sa fiche." />
        }
        renderItem={({ item }) => (
          <LinkRow
            icon="link-outline"
            title={item.name}
            subtitle={item.setCount > 0 ? pluralize(item.setCount, 'série') : 'Aucune série'}
            onPress={() => navigation.navigate('ExerciseCatalog', { mode: 'link', name: item.name })}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xl, gap: spacing.sm },
});
