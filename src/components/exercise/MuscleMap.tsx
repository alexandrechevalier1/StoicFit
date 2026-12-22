import { StyleSheet, Text, View } from 'react-native';
import Body from 'react-native-body-highlighter';
import { BODY_SLUGS, getExerciseBodyParts } from '../../domain/bodyMap';
import { MUSCLE_LABELS } from '../../data/catalog/labels';
import type { CatalogExercise } from '../../models';
import { useProfileStore } from '../../store/profileStore';
import { useThemeColors } from '../../theme/useThemeColors';
import { spacing, typography } from '../../theme/tokens';

/** Muscles travaillés, de face et de dos, avec une légende en toutes lettres. */
export default function MuscleMap({ exercise }: { exercise: CatalogExercise }) {
  const colors = useThemeColors();
  const gender = useProfileStore((state) => (state.profile?.sex === 'femme' ? 'female' : 'male'));
  const intensities = new Map(getExerciseBodyParts(exercise).map(({ slug, intensity }) => [slug, intensity]));
  // La librairie a ses propres couleurs par zone, qui passent avant `defaultFill` : on colore donc tout.
  const data = BODY_SLUGS.map((slug) => {
    const intensity = intensities.get(slug);
    return { slug, color: intensity === 2 ? colors.primary : intensity === 1 ? colors.muscleSecondary : colors.border };
  });

  const legend = [
    { label: 'Principal', color: colors.primary, muscles: exercise.primary },
    { label: 'Secondaire', color: colors.muscleSecondary, muscles: exercise.secondary },
  ].filter(({ muscles }) => muscles.length > 0);

  return (
    <View style={styles.container}>
      <View style={styles.bodies} accessible={false} importantForAccessibility="no-hide-descendants">
        {(['front', 'back'] as const).map((side) => (
          <Body
            key={side}
            data={data}
            side={side}
            gender={gender}
            scale={0.7}
            border={colors.subtleText}
          />
        ))}
      </View>
      {legend.map(({ label, color, muscles }) => (
        <View key={label} style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[typography.body, styles.flex, { color: colors.text }]}>
            <Text style={{ color: colors.subtleText }}>{label} : </Text>
            {muscles.map((muscle) => MUSCLE_LABELS[muscle]).join(', ')}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  flex: { flex: 1 },
  bodies: { flexDirection: 'row', justifyContent: 'space-evenly', marginBottom: spacing.sm },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
