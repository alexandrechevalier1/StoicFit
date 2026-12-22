import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Body from 'react-native-body-highlighter';
import { LEVEL_LABELS } from '../../data/catalog/labels';
import { BODY_SLUGS } from '../../domain/bodyMap';
import { analyzeImprovements, formatSets } from '../../domain/improvements';
import { getGroupForSlug, MUSCLE_GROUP_IDS, MUSCLE_GROUPS, type MuscleGroup } from '../../domain/muscleGroups';
import { computeMuscleVolume, prepareSets } from '../../domain/muscleVolume';
import { formatTarget, getVolumeStatus, OBJECTIVE_LABELS, resolveTargets, STATUS_LABELS, type VolumeStatus } from '../../domain/volumeTargets';
import { useProfileStore } from '../../store/profileStore';
import { useProgramStore } from '../../store/programStore';
import { DEFAULT_LEVEL, DEFAULT_OBJECTIVE, useTrainingSettingsStore } from '../../store/trainingSettingsStore';
import { useThemeColors } from '../../theme/useThemeColors';
import { SCREEN_PADDING, spacing, TOUCH_TARGET, typography } from '../../theme/tokens';
import { pluralize } from '../../utils/confirm';
import { getLocalDateKey } from '../../utils/nutritionDate';
import { LinkRow, ProgressBar, Segmented } from '../ui';
import ImprovementsCard from './ImprovementsCard';
import MuscleDetailSheet from './MuscleDetailSheet';
import SectionCard from './SectionCard';
import TrainingSettingsSheet from './TrainingSettingsSheet';
import { volumeColor } from './volumeColors';

const PERIODS = [
  { value: 7, label: '7 jours' },
  { value: 30, label: '30 jours' },
  { value: 90, label: '3 mois' },
];

const LEGEND: VolumeStatus[] = ['low', 'onTarget', 'high'];

/** Volume par muscle sur le schéma du corps, priorités et détail. */
export default function MuscleAnalysis({ onOpenUnlinked }: { onOpenUnlinked: () => void }) {
  const colors = useThemeColors();
  const setLogs = useProgramStore((state) => state.setLogs);
  const profile = useProfileStore((state) => state.profile);
  const { level, objective, secondaryWeight, targetOverrides, setTarget } = useTrainingSettingsStore();
  const [periodDays, setPeriodDays] = useState(30);
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | null>(null);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
  const todayKey = getLocalDateKey();

  const targets = useMemo(
    () => resolveTargets(level ?? DEFAULT_LEVEL, objective ?? DEFAULT_OBJECTIVE, targetOverrides),
    [level, objective, targetOverrides]
  );
  const prepared = useMemo(() => prepareSets(setLogs, todayKey), [setLogs, todayKey]);
  const report = useMemo(
    () => computeMuscleVolume(prepared, todayKey, periodDays, secondaryWeight),
    [prepared, todayKey, periodDays, secondaryWeight]
  );
  const improvements = useMemo(
    () =>
      analyzeImprovements(prepared, todayKey, {
        targets,
        objective: objective ?? DEFAULT_OBJECTIVE,
        secondaryWeight,
        plannedDaysPerWeek: profile?.trainingFrequencyPerWeek,
      }),
    [prepared, todayKey, targets, objective, secondaryWeight, profile?.trainingFrequencyPerWeek]
  );

  const statusOf = (group: MuscleGroup) => getVolumeStatus(report.groups[group].weeklySets, targets[group]);
  const bodyData = BODY_SLUGS.map((slug) => {
    const group = getGroupForSlug(slug);
    return { slug, color: volumeColor(colors, group && statusOf(group)) };
  });

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Segmented options={PERIODS} value={periodDays} onChange={setPeriodDays} />

        <SectionCard
          title="Volume par muscle"
          caption={
            report.days < periodDays && prepared.firstDateKey
              ? `Moyenne par semaine sur ${report.days} jours, début de votre historique`
              : 'Séries de travail, en moyenne par semaine'
          }
        >
          <View style={styles.bodies}>
            {(['front', 'back'] as const).map((side) => (
              <View key={side} style={styles.bodySide}>
                <Body
                  data={bodyData}
                  side={side}
                  gender={profile?.sex === 'femme' ? 'female' : 'male'}
                  scale={0.75}
                  border={colors.subtleText}
                  onBodyPartPress={(part) => {
                    const group = getGroupForSlug(part.slug);
                    if (group) setSelectedGroup(group);
                  }}
                />
                <Text style={[typography.caption, { color: colors.subtleText }]}>{side === 'front' ? 'Avant' : 'Arrière'}</Text>
              </View>
            ))}
          </View>
          <View style={styles.legend}>
            {LEGEND.map((status) => (
              <View key={status} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: volumeColor(colors, status) }]} />
                <Text style={[typography.caption, { color: colors.text }]}>{STATUS_LABELS[status]}</Text>
              </View>
            ))}
          </View>
          <Text style={[typography.caption, styles.centered, { color: colors.subtleText }]}>
            Appuyez sur un muscle pour voir le détail.
          </Text>
        </SectionCard>

        {report.unlinkedSets > 0 ? (
          <LinkRow
            icon="link-outline"
            title={`${pluralize(report.unlinkedSets, 'série non comptée', 'séries non comptées')}`}
            subtitle="Associez une fiche à ces exercices"
            onPress={onOpenUnlinked}
          />
        ) : null}

        <LinkRow
          icon="options-outline"
          title="Cibles de volume"
          subtitle={
            level && objective
              ? `${LEVEL_LABELS[level]} · ${OBJECTIVE_LABELS[objective]}`
              : 'Précisez votre niveau et votre objectif'
          }
          onPress={() => setIsSettingsVisible(true)}
        />

        <ImprovementsCard report={improvements} />

        <SectionCard title="Détail par muscle" caption="Séries par semaine / cible. Cardio et sauts non comptés.">
          <View>
            {MUSCLE_GROUP_IDS.map((group) => {
              const { weeklySets } = report.groups[group];
              const status = statusOf(group);
              return (
                <Pressable
                  key={group}
                  onPress={() => setSelectedGroup(group)}
                  accessibilityRole="button"
                  accessibilityLabel={`${MUSCLE_GROUPS[group].label} : ${formatSets(weeklySets)} séries par semaine, cible : ${formatTarget(targets[group])}, ${STATUS_LABELS[status]}`}
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
                >
                  <View style={styles.rowText}>
                    <Text style={[typography.body, styles.flex, { color: colors.text }]}>{MUSCLE_GROUPS[group].label}</Text>
                    <Text style={[typography.number, { color: colors.text }]}>
                      {formatSets(weeklySets)}
                      <Text style={[typography.caption, { color: colors.subtleText }]}>
                        {' '}
                        / {formatTarget(targets[group])}
                      </Text>
                    </Text>
                  </View>
                  <ProgressBar progress={weeklySets / targets[group].max} color={volumeColor(colors, status)} height={6} />
                </Pressable>
              );
            })}
          </View>
        </SectionCard>
      </ScrollView>

      <MuscleDetailSheet
        group={selectedGroup}
        onClose={() => setSelectedGroup(null)}
        prepared={prepared}
        report={report}
        targets={targets}
        onTargetChange={setTarget}
        secondaryWeight={secondaryWeight}
        todayKey={todayKey}
      />
      <TrainingSettingsSheet visible={isSettingsVisible} onClose={() => setIsSettingsVisible(false)} targets={targets} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xxl, gap: spacing.md },
  bodies: { flexDirection: 'row', justifyContent: 'space-evenly' },
  bodySide: { alignItems: 'center', gap: spacing.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  centered: { textAlign: 'center' },
  row: { gap: spacing.xs + 2, paddingVertical: spacing.sm, minHeight: TOUCH_TARGET },
  rowText: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
});
