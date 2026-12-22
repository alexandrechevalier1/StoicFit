import { StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../../theme/useThemeColors';
import { spacing, typography } from '../../theme/tokens';
import Chip from './Chip';

type Props<T extends string | number> = {
  title: string;
  hint?: string;
  options: readonly T[];
  getLabel: (value: T) => string;
  /** Une ou plusieurs options actives. */
  selected: readonly T[];
  onPress: (value: T) => void;
};

/** Question suivie de réponses en pastilles. */
export default function ChipSelect<T extends string | number>({ title, hint, options, getLabel, selected, onPress }: Props<T>) {
  const colors = useThemeColors();
  return (
    <View style={styles.group}>
      <Text style={[typography.captionStrong, { color: colors.subtleText }]}>{title}</Text>
      {hint ? <Text style={[typography.caption, { color: colors.subtleText }]}>{hint}</Text> : null}
      <View style={styles.chips}>
        {options.map((option) => (
          <Chip key={option} label={getLabel(option)} selected={selected.includes(option)} onPress={() => onPress(option)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
