import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import ExerciseRow, { EXERCISE_ROW_HEIGHT } from '../components/exercise/ExerciseRow';
import FilterSheet from '../components/exercise/FilterSheet';
import { Button, Chip, EmptyState, IconButton, LinkRow, ScreenHeader } from '../components/ui';
import { CATALOG } from '../data/catalog';
import { MUSCLES, MUSCLE_LABELS } from '../data/catalog/labels';
import { listUnlinkedExercises, matchCatalogId, nameKey } from '../domain/exerciseMatching';
import { EMPTY_FILTERS, searchExercises, type ExerciseFilters } from '../domain/exerciseSearch';
import type { CatalogExercise, Muscle } from '../models';
import type { SeancesStackParamList } from '../navigation/RootNavigator';
import { useFavoritesStore } from '../store/favoritesStore';
import { useProgramStore } from '../store/programStore';
import { useThemeColors } from '../theme/useThemeColors';
import { radius, SCREEN_PADDING, spacing, typography } from '../theme/tokens';
import { pluralize } from '../utils/confirm';

type Props = NativeStackScreenProps<SeancesStackParamList, 'ExerciseCatalog'>;

type Selection = { name: string; catalogId?: string };

const ROW_STRIDE = EXERCISE_ROW_HEIGHT + spacing.sm;

const TITLES = {
  browse: 'Exercices',
  add: 'Ajouter des exercices',
  link: 'Associer une fiche',
} as const;

export default function ExerciseCatalogScreen({ route, navigation }: Props) {
  const params = route.params;
  const { mode } = params;
  const addExercise = useProgramStore((state) => state.addExercise);
  const linkExercise = useProgramStore((state) => state.linkExercise);
  const linkExercisesByName = useProgramStore((state) => state.linkExercisesByName);
  const programs = useProgramStore((state) => state.programs);
  const setLogs = useProgramStore((state) => state.setLogs);
  const favoriteIds = useFavoritesStore((state) => state.favoriteIds);
  const colors = useThemeColors();

  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
  const [isFilterSheetVisible, setIsFilterSheetVisible] = useState(false);
  const [selection, setSelection] = useState<Selection[]>([]);

  // La frappe reste fluide : la liste suit avec un léger décalage si besoin.
  const deferredFilters = useDeferredValue(filters);
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const results = useMemo(
    () => searchExercises(CATALOG, deferredFilters, favorites),
    [deferredFilters, favorites]
  );
  const unlinkedCount = useMemo(
    () => (mode === 'browse' ? listUnlinkedExercises(programs, setLogs).length : 0),
    [mode, programs, setLogs]
  );
  const selectedIds = useMemo(() => new Set(selection.map((item) => item.catalogId)), [selection]);
  const customSelection = selection.filter((item) => item.catalogId === undefined);

  const trimmedQuery = filters.query.trim();
  const canCreate =
    mode === 'add' &&
    trimmedQuery.length > 0 &&
    matchCatalogId(trimmedQuery) === undefined &&
    !customSelection.some((item) => nameKey(item.name) === nameKey(trimmedQuery));
  const sheetFilterCount = filters.equipments.length + filters.levels.length;

  const openInfo = useCallback(
    (exercise: CatalogExercise) => navigation.navigate('ExerciseInfo', { catalogId: exercise.id }),
    [navigation]
  );

  const handlePressExercise = useCallback(
    (exercise: CatalogExercise) => {
      if (params.mode === 'browse') {
        openInfo(exercise);
      } else if (params.mode === 'link') {
        if (params.exerciseId) linkExercise(params.exerciseId, exercise.id);
        else linkExercisesByName(params.name, exercise.id);
        navigation.goBack();
      } else {
        setSelection((prev) =>
          prev.some((item) => item.catalogId === exercise.id)
            ? prev.filter((item) => item.catalogId !== exercise.id)
            : [...prev, { name: exercise.name, catalogId: exercise.id }]
        );
      }
    },
    [params, openInfo, linkExercise, linkExercisesByName, navigation]
  );

  const toggleMuscle = (muscle: Muscle) =>
    setFilters((prev) => ({
      ...prev,
      muscles: prev.muscles.includes(muscle) ? prev.muscles.filter((m) => m !== muscle) : [...prev.muscles, muscle],
    }));

  const handleCreateCustom = () => {
    setSelection((prev) => [...prev, { name: trimmedQuery }]);
    setFilters((prev) => ({ ...prev, query: '' }));
  };

  const handleConfirm = () => {
    if (params.mode !== 'add') return;
    const { programId, seanceId } = params;
    const now = Date.now();
    selection.forEach((item, index) => addExercise(programId, seanceId, { id: `${now}-${index}`, ...item }));
    navigation.goBack();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={TITLES[mode]}
        subtitle={mode === 'link' ? `Pour « ${params.name} »` : pluralize(results.length, 'exercice')}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.searchBlock}>
        <View style={[styles.searchField, { backgroundColor: colors.card }]}>
          <Ionicons name="search" size={18} color={colors.subtleText} />
          <TextInput
            style={[typography.body, styles.searchInput, { color: colors.text }]}
            value={filters.query}
            onChangeText={(query) => setFilters((prev) => ({ ...prev, query }))}
            placeholder={mode === 'add' ? 'Rechercher ou créer un exercice' : 'Rechercher un exercice'}
            placeholderTextColor={colors.subtleText}
            autoCorrect={false}
          />
          {filters.query.length > 0 ? (
            <IconButton
              icon="close-circle"
              label="Effacer la recherche"
              tone="neutral"
              size={28}
              onPress={() => setFilters((prev) => ({ ...prev, query: '' }))}
            />
          ) : null}
        </View>

        {canCreate ? (
          <Pressable
            onPress={handleCreateCustom}
            accessibilityRole="button"
            style={({ pressed }) => [styles.createRow, { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="add-circle" size={20} color={colors.primary} />
            <Text style={[typography.bodyStrong, styles.flex, { color: colors.primary }]} numberOfLines={1}>
              Créer « {trimmedQuery} »
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.chipBar}
        contentContainerStyle={styles.chipBarContent}
      >
        <Chip
          label={sheetFilterCount > 0 ? `Filtres (${sheetFilterCount})` : 'Filtres'}
          icon="options-outline"
          selected={sheetFilterCount > 0}
          onPress={() => setIsFilterSheetVisible(true)}
        />
        <Chip
          label="Favoris"
          icon={filters.favoritesOnly ? 'star' : 'star-outline'}
          selected={filters.favoritesOnly}
          onPress={() => setFilters((prev) => ({ ...prev, favoritesOnly: !prev.favoritesOnly }))}
        />
        {MUSCLES.map((muscle) => (
          <Chip
            key={muscle}
            label={MUSCLE_LABELS[muscle]}
            selected={filters.muscles.includes(muscle)}
            onPress={() => toggleMuscle(muscle)}
          />
        ))}
      </ScrollView>

      {/* Hors de la liste : getItemLayout suppose que les lignes commencent en haut. */}
      {unlinkedCount > 0 ? (
        <View style={styles.banner}>
          <LinkRow
            icon="link-outline"
            title={`${pluralize(unlinkedCount, 'exercice')} sans fiche`}
            subtitle="Associe-les au catalogue"
            onPress={() => navigation.navigate('UnlinkedExercises')}
          />
        </View>
      ) : null}

      {customSelection.length > 0 ? (
        <View style={styles.customRow}>
          {customSelection.map((item) => (
            <Chip
              key={item.name}
              label={item.name}
              icon="close"
              selected
              onPress={() => setSelection((prev) => prev.filter((other) => other !== item))}
            />
          ))}
        </View>
      ) : null}

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <ExerciseRow
              exercise={item}
              onPress={handlePressExercise}
              isFavorite={favorites.has(item.id)}
              isSelected={mode === 'add' ? selectedIds.has(item.id) : undefined}
              onOpenInfo={mode === 'browse' ? undefined : openInfo}
            />
          </View>
        )}
        getItemLayout={(_, index) => ({ length: ROW_STRIDE, offset: ROW_STRIDE * index, index })}
        initialNumToRender={10}
        windowSize={7}
        style={styles.flex}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <EmptyState
            icon={filters.favoritesOnly ? 'star-outline' : 'search-outline'}
            title={filters.favoritesOnly && favorites.size === 0 ? 'Aucun favori' : 'Aucun exercice trouvé'}
            message={
              filters.favoritesOnly && favorites.size === 0
                ? 'Ajoute un exercice à tes favoris depuis sa fiche, avec l’étoile.'
                : mode === 'add'
                  ? 'Retire un filtre, ou utilise « Créer » pour ajouter ton propre exercice.'
                  : 'Essaie un autre mot ou retire un filtre.'
            }
          />
        }
      />

      {selection.length > 0 ? (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button label={`Ajouter ${pluralize(selection.length, 'exercice')}`} icon="checkmark" onPress={handleConfirm} />
        </View>
      ) : null}

      <FilterSheet
        visible={isFilterSheetVisible}
        onClose={() => setIsFilterSheetVisible(false)}
        filters={filters}
        onChange={setFilters}
        resultCount={results.length}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  searchBlock: { paddingHorizontal: SCREEN_PADDING, gap: spacing.sm, marginBottom: spacing.sm },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  searchInput: { flex: 1, paddingVertical: spacing.sm },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  chipBar: { flexGrow: 0, marginBottom: spacing.md },
  chipBarContent: { paddingHorizontal: SCREEN_PADDING, gap: spacing.sm },
  banner: { paddingHorizontal: SCREEN_PADDING, marginBottom: spacing.md },
  customRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: spacing.md,
  },
  listContent: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xl },
  item: { height: ROW_STRIDE },
  footer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
