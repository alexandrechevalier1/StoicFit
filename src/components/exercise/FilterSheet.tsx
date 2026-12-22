import { StyleSheet, Text, View } from 'react-native';
import { EQUIPMENTS, EQUIPMENT_LABELS, LEVELS, LEVEL_LABELS, MUSCLES, MUSCLE_LABELS } from '../../data/catalog/labels';
import type { ExerciseFilters } from '../../domain/exerciseSearch';
import { useThemeColors } from '../../theme/useThemeColors';
import { spacing, typography } from '../../theme/tokens';
import { pluralize } from '../../utils/confirm';
import { Button, Chip, Sheet } from '../ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  filters: ExerciseFilters;
  onChange: (filters: ExerciseFilters) => void;
  resultCount: number;
};

const toggle = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

export default function FilterSheet({ visible, onClose, filters, onChange, resultCount }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Filtres">
      <ChipGroup
        title="Matériel"
        options={EQUIPMENTS}
        labels={EQUIPMENT_LABELS}
        selected={filters.equipments}
        onToggle={(value) => onChange({ ...filters, equipments: toggle(filters.equipments, value) })}
      />
      <ChipGroup
        title="Niveau"
        options={LEVELS}
        labels={LEVEL_LABELS}
        selected={filters.levels}
        onToggle={(value) => onChange({ ...filters, levels: toggle(filters.levels, value) })}
      />
      <ChipGroup
        title="Muscle principal"
        options={MUSCLES}
        labels={MUSCLE_LABELS}
        selected={filters.muscles}
        onToggle={(value) => onChange({ ...filters, muscles: toggle(filters.muscles, value) })}
      />
      <Button label={`Voir ${pluralize(resultCount, 'exercice')}`} onPress={onClose} />
      <Button
        label="Réinitialiser"
        variant="plain"
        onPress={() => onChange({ ...filters, muscles: [], equipments: [], levels: [], favoritesOnly: false })}
      />
    </Sheet>
  );
}

type ChipGroupProps<T extends string> = {
  title: string;
  options: T[];
  labels: Record<T, string>;
  selected: T[];
  onToggle: (value: T) => void;
};

function ChipGroup<T extends string>({ title, options, labels, selected, onToggle }: ChipGroupProps<T>) {
  const colors = useThemeColors();
  return (
    <View style={styles.group}>
      <Text style={[typography.captionStrong, styles.overline, { color: colors.subtleText }]}>{title}</Text>
      <View style={styles.chips}>
        {options.map((option) => (
          <Chip key={option} label={labels[option]} selected={selected.includes(option)} onPress={() => onToggle(option)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  overline: { textTransform: 'uppercase', letterSpacing: 0.6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
