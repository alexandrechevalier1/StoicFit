import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LEVEL_LABELS, LEVELS } from '../../data/catalog/labels';
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, type MuscleGroup } from '../../domain/muscleGroups';
import { formatTarget, OBJECTIVE_LABELS, type TrainingObjective, type VolumeTargets } from '../../domain/volumeTargets';
import { useTrainingSettingsStore } from '../../store/trainingSettingsStore';
import { useThemeColors } from '../../theme/useThemeColors';
import { spacing, TOUCH_TARGET, typography } from '../../theme/tokens';
import { formatWeight } from '../../utils/format';
import { Button, Chip, Sheet } from '../ui';
import TargetEditor from './TargetEditor';

type Props = {
  visible: boolean;
  onClose: () => void;
  targets: VolumeTargets;
};

const OBJECTIVES = Object.keys(OBJECTIVE_LABELS) as TrainingObjective[];
const SECONDARY_WEIGHTS = [0, 0.25, 0.5, 0.75, 1];

/** Niveau, objectif et cibles de volume par muscle. */
export default function TrainingSettingsSheet({ visible, onClose, targets }: Props) {
  const colors = useThemeColors();
  const settings = useTrainingSettingsStore();
  const [openGroup, setOpenGroup] = useState<MuscleGroup | null>(null);
  const hasOverrides = Object.keys(settings.targetOverrides).length > 0;

  return (
    <Sheet visible={visible} onClose={onClose} title="Cibles de volume">
      <ChipRow title="Votre niveau" options={LEVELS} selected={settings.level} getLabel={(level) => LEVEL_LABELS[level]} onSelect={settings.setLevel} />
      <ChipRow
        title="Votre objectif"
        options={OBJECTIVES}
        selected={settings.objective}
        getLabel={(objective) => OBJECTIVE_LABELS[objective]}
        onSelect={settings.setObjective}
      />
      <ChipRow
        title="Muscle secondaire : part d’une série"
        options={SECONDARY_WEIGHTS}
        selected={settings.secondaryWeight}
        getLabel={formatWeight}
        onSelect={settings.setSecondaryWeight}
      />

      <View style={styles.group}>
        <Text style={[typography.captionStrong, { color: colors.subtleText }]}>Séries par semaine et par muscle</Text>
        <Text style={[typography.caption, { color: colors.subtleText }]}>
          Ce sont des repères de départ, pas des seuils exacts. Appuyez sur un muscle pour ajuster sa cible.
        </Text>
        {MUSCLE_GROUP_IDS.map((group) => {
          const isOpen = openGroup === group;
          return (
            <View key={group} style={[styles.target, { borderTopColor: colors.border }]}>
              <Pressable
                onPress={() => setOpenGroup(isOpen ? null : group)}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                style={styles.targetHeader}
              >
                <Text style={[typography.body, styles.flex, { color: colors.text }]}>{MUSCLE_GROUPS[group].label}</Text>
                <Text style={[typography.number, { color: settings.targetOverrides[group] ? colors.primary : colors.text }]}>
                  {formatTarget(targets[group])}
                </Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.subtleText} />
              </Pressable>
              {isOpen ? (
                <TargetEditor group={group} target={targets[group]} onChange={(target) => settings.setTarget(group, target)} />
              ) : null}
            </View>
          );
        })}
      </View>

      <Button label="Terminé" onPress={onClose} />
      {hasOverrides ? <Button label="Revenir aux cibles par défaut" variant="plain" onPress={settings.resetTargets} /> : null}
    </Sheet>
  );
}

type ChipRowProps<T extends string | number> = {
  title: string;
  options: T[];
  selected: T | null;
  getLabel: (value: T) => string;
  onSelect: (value: T) => void;
};

function ChipRow<T extends string | number>({ title, options, selected, getLabel, onSelect }: ChipRowProps<T>) {
  const colors = useThemeColors();
  return (
    <View style={styles.group}>
      <Text style={[typography.captionStrong, { color: colors.subtleText }]}>{title}</Text>
      <View style={styles.chips}>
        {options.map((option) => (
          <Chip key={option} label={getLabel(option)} selected={option === selected} onPress={() => onSelect(option)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  target: { borderTopWidth: StyleSheet.hairlineWidth, paddingBottom: spacing.xs },
  targetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: TOUCH_TARGET },
});
