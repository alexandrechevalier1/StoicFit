import { StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../theme/useThemeColors';
import { typography } from '../theme/tokens';
import { workingSets } from '../utils/workoutHistory';

type Props = {
  /** Séries du même exercice, dans l'ordre. */
  sets: { isWarmup?: boolean }[];
  index: number;
};

/** Numéro d'une série : les échauffements portent un « É » et ne décalent pas la numérotation. */
export default function SetBadge({ sets, index }: Props) {
  const colors = useThemeColors();
  const label = sets[index].isWarmup ? 'É' : String(workingSets(sets.slice(0, index + 1)).length);

  return (
    <View style={[styles.badge, { backgroundColor: colors.cardMuted }]}>
      <Text style={[typography.captionStrong, styles.text, { color: colors.subtleText }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  text: { fontVariant: ['tabular-nums'] },
});
