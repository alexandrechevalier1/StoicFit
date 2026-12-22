import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '../../data/catalog/labels';
import { getExerciseThumbnail } from '../../media/exerciseMedia';
import type { CatalogExercise } from '../../models';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, spacing, typography } from '../../theme/tokens';
import { Thumbnail } from '../ui';

export const EXERCISE_ROW_HEIGHT = 72;

type Props = {
  exercise: CatalogExercise;
  onPress: (exercise: CatalogExercise) => void;
  isFavorite?: boolean;
  /** Défini en mode sélection : la ligne devient une case à cocher. */
  isSelected?: boolean;
  /** Bouton « fiche » séparé, quand l'appui sur la ligne fait autre chose. */
  onOpenInfo?: (exercise: CatalogExercise) => void;
};

function ExerciseRow({ exercise, onPress, isFavorite, isSelected, onOpenInfo }: Props) {
  const colors = useThemeColors();
  const isSelectable = isSelected !== undefined;

  return (
    <View style={[styles.row, { backgroundColor: colors.card }]}>
      <Pressable
        onPress={() => onPress(exercise)}
        accessibilityRole={isSelectable ? 'checkbox' : 'button'}
        accessibilityState={isSelectable ? { checked: isSelected } : undefined}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}
      >
        <Thumbnail fallbackImage={getExerciseThumbnail(exercise.id)} fallbackIcon="fitness-outline" />
        <View style={styles.body}>
          <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
            {exercise.name}
          </Text>
          <Text style={[typography.caption, { color: colors.subtleText }]} numberOfLines={1}>
            {exercise.primary.map((m) => MUSCLE_LABELS[m]).join(', ')} · {EQUIPMENT_LABELS[exercise.equipment]}
          </Text>
        </View>
        {isFavorite ? <Ionicons name="star" size={16} color={colors.warning} accessibilityLabel="Favori" /> : null}
        <Ionicons
          name={!isSelectable ? 'chevron-forward' : isSelected ? 'checkmark-circle' : 'ellipse-outline'}
          size={isSelectable ? 24 : 18}
          color={isSelected ? colors.primary : colors.subtleText}
        />
      </Pressable>
      {onOpenInfo ? (
        <Pressable
          onPress={() => onOpenInfo(exercise)}
          accessibilityRole="button"
          accessibilityLabel={`Fiche de ${exercise.name}`}
          style={({ pressed }) => [styles.info, { borderLeftColor: colors.border }, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="information-circle-outline" size={24} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export default memo(ExerciseRow);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: EXERCISE_ROW_HEIGHT, borderRadius: radius.lg, overflow: 'hidden' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  body: { flex: 1, gap: 2 },
  info: { width: 48, alignItems: 'center', justifyContent: 'center', borderLeftWidth: StyleSheet.hairlineWidth },
});
