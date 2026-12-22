import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import ExerciseAnimation from '../components/exercise/ExerciseAnimation';
import ExerciseRow from '../components/exercise/ExerciseRow';
import MuscleMap from '../components/exercise/MuscleMap';
import { EmptyState, IconButton, ScreenHeader } from '../components/ui';
import { CATALOG, getCatalogExercise } from '../data/catalog';
import { COMMON_MISTAKES } from '../data/catalog/commonMistakes';
import { EQUIPMENT_LABELS, LEVEL_LABELS } from '../data/catalog/labels';
import { findSimilarExercises } from '../domain/similarExercises';
import type { SeancesStackParamList } from '../navigation/RootNavigator';
import { useFavoritesStore } from '../store/favoritesStore';
import { useThemeColors } from '../theme/useThemeColors';
import { radius, SCREEN_PADDING, spacing, typography } from '../theme/tokens';

type Props = NativeStackScreenProps<SeancesStackParamList, 'ExerciseInfo'>;

export default function ExerciseInfoScreen({ route, navigation }: Props) {
  const exercise = getCatalogExercise(route.params.catalogId);
  const favoriteIds = useFavoritesStore((state) => state.favoriteIds);
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
  const colors = useThemeColors();
  const similar = useMemo(() => (exercise ? findSimilarExercises(exercise, CATALOG) : []), [exercise]);

  if (!exercise) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Exercice" onBack={() => navigation.goBack()} />
        <EmptyState icon="help-circle-outline" title="Exercice introuvable" message="Cette fiche n’existe plus dans le catalogue." />
      </View>
    );
  }

  const isFavorite = favoriteIds.includes(exercise.id);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Fiche"
        onBack={() => navigation.goBack()}
        actions={
          <IconButton
            icon={isFavorite ? 'star' : 'star-outline'}
            label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            onPress={() => toggleFavorite(exercise.id)}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ExerciseAnimation catalogId={exercise.id} name={exercise.name} />

        <View style={styles.titleBlock}>
          <Text style={[typography.title, { color: colors.text }]}>{exercise.name}</Text>
          <Text style={[typography.caption, { color: colors.subtleText }]}>
            {EQUIPMENT_LABELS[exercise.equipment]} · {LEVEL_LABELS[exercise.level]}
          </Text>
        </View>

        <Section title="Exécution">
          {exercise.steps.map((step, index) => (
            <View key={step} style={styles.step}>
              <View style={[styles.stepIndex, { backgroundColor: colors.primarySoft }]}>
                <Text style={[typography.captionStrong, { color: colors.primary }]}>{index + 1}</Text>
              </View>
              <Text style={[typography.body, styles.flex, { color: colors.text }]}>{step}</Text>
            </View>
          ))}
        </Section>

        <Section title="Erreurs fréquentes">
          {COMMON_MISTAKES[exercise.family].map((mistake) => (
            <View key={mistake} style={styles.step}>
              <Text style={[typography.bodyStrong, { color: colors.warning }]}>•</Text>
              <Text style={[typography.body, styles.flex, { color: colors.text }]}>{mistake}</Text>
            </View>
          ))}
        </Section>

        <Section title="Muscles travaillés">
          <MuscleMap exercise={exercise} />
        </Section>

        {similar.length > 0 ? (
          <View style={styles.similar}>
            <Text style={[typography.headline, { color: colors.text }]} accessibilityRole="header">
              Exercices équivalents
            </Text>
            {similar.map((item) => (
              <ExerciseRow
                key={item.id}
                exercise={item}
                isFavorite={favoriteIds.includes(item.id)}
                onPress={() => navigation.push('ExerciseInfo', { catalogId: item.id })}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Text style={[typography.headline, { color: colors.text }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xxl, gap: spacing.md },
  titleBlock: { gap: spacing.xs, paddingVertical: spacing.xs },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md },
  stepIndex: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  similar: { gap: spacing.sm, marginTop: spacing.sm },
});
