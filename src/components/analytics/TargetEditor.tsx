import { StyleSheet, Text, View } from 'react-native';
import { MUSCLE_GROUPS, type MuscleGroup } from '../../domain/muscleGroups';
import { adjustTarget, type VolumeTarget } from '../../domain/volumeTargets';
import { useThemeColors } from '../../theme/useThemeColors';
import { spacing, typography } from '../../theme/tokens';
import { IconButton } from '../ui';

type Props = {
  group: MuscleGroup;
  target: VolumeTarget;
  onChange: (target: VolumeTarget) => void;
};

/** Minimum et maximum de séries par semaine pour un muscle. */
export default function TargetEditor({ group, target, onChange }: Props) {
  const label = MUSCLE_GROUPS[group].label;
  return (
    <View style={styles.row}>
      {(['min', 'max'] as const).map((bound) => (
        <Stepper
          key={bound}
          title={bound === 'min' ? 'Minimum' : 'Maximum'}
          accessibilityName={`${label}, ${bound === 'min' ? 'minimum' : 'maximum'}`}
          value={target[bound]}
          onChange={(value) => onChange(adjustTarget(target, bound, value))}
        />
      ))}
    </View>
  );
}

type StepperProps = { title: string; accessibilityName: string; value: number; onChange: (value: number) => void };

function Stepper({ title, accessibilityName, value, onChange }: StepperProps) {
  const colors = useThemeColors();
  return (
    <View style={styles.stepper}>
      <Text style={[typography.caption, { color: colors.subtleText }]}>{title}</Text>
      <View style={styles.controls}>
        <IconButton icon="remove" label={`${accessibilityName} : diminuer`} variant="tinted" size={36} onPress={() => onChange(value - 1)} />
        <Text style={[typography.number, styles.value, { color: colors.text }]}>{value}</Text>
        <IconButton icon="add" label={`${accessibilityName} : augmenter`} variant="tinted" size={36} onPress={() => onChange(value + 1)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.lg },
  stepper: { flex: 1, gap: spacing.xs },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { minWidth: 28, textAlign: 'center' },
});
