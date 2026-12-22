import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatSets } from '../../domain/improvements';
import { MUSCLE_GROUPS, type MuscleGroup } from '../../domain/muscleGroups';
import { computeGroupTrend, daysBetween, findLastSession, type MuscleVolumeReport, type PreparedSets } from '../../domain/muscleVolume';
import { formatTarget, getVolumeStatus, STATUS_LABELS, type VolumeTarget, type VolumeTargets } from '../../domain/volumeTargets';
import { useThemeColors } from '../../theme/useThemeColors';
import { spacing, typography } from '../../theme/tokens';
import { pluralize } from '../../utils/confirm';
import { formatRelativeDay } from '../../utils/format';
import { parseLocalDateKey } from '../../utils/nutritionDate';
import { Sheet } from '../ui';
import BarChart from './BarChart';
import TargetEditor from './TargetEditor';
import { volumeColor } from './volumeColors';

type Props = {
  group: MuscleGroup | null;
  onClose: () => void;
  prepared: PreparedSets;
  report: MuscleVolumeReport;
  targets: VolumeTargets;
  onTargetChange: (group: MuscleGroup, target: VolumeTarget) => void;
  secondaryWeight: number;
  todayKey: string;
};

const TREND_WEEKS = 8;
const HALF = TREND_WEEKS / 2;

const shortDate = (dateKey: string) => `${dateKey.slice(8)}/${dateKey.slice(5, 7)}`;
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Volume, tendance, dernière séance et exercices d'un muscle. */
export default function MuscleDetailSheet({
  group,
  onClose,
  prepared,
  report,
  targets,
  onTargetChange,
  secondaryWeight,
  todayKey,
}: Props) {
  const colors = useThemeColors();
  // On garde le dernier muscle affiché pendant l'animation de fermeture.
  const lastGroup = useRef<MuscleGroup>('chest');
  if (group) lastGroup.current = group;
  const shown = lastGroup.current;

  const volume = report.groups[shown];
  const target = targets[shown];
  const status = getVolumeStatus(volume.weeklySets, target);
  const trend = computeGroupTrend(prepared, shown, todayKey, TREND_WEEKS, secondaryWeight);
  const lastSession = findLastSession(prepared, shown);
  const hasFullTrend = prepared.firstDateKey !== undefined && daysBetween(prepared.firstDateKey, todayKey) >= TREND_WEEKS * 7 - 1;
  const recent = average(trend.slice(HALF).map((point) => point.sets));
  const before = average(trend.slice(0, HALF).map((point) => point.sets));

  return (
    <Sheet visible={group !== null} onClose={onClose} title={MUSCLE_GROUPS[shown].label}>
      <View>
        <Text style={[typography.numberLarge, { color: colors.text }]}>
          {formatSets(volume.weeklySets)}
          <Text style={[typography.body, { color: colors.subtleText }]}> séries par semaine</Text>
        </Text>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: volumeColor(colors, status) }]} />
          <Text style={[typography.caption, styles.flex, { color: colors.text }]}>
            {STATUS_LABELS[status]} · cible : {formatTarget(target)} · {report.days} derniers jours
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>Tendance</Text>
        <Text style={[typography.caption, { color: colors.subtleText }]}>
          {hasFullTrend
            ? `${formatSets(recent)} séries par semaine sur les ${HALF} dernières semaines, contre ${formatSets(before)} les ${HALF} précédentes.`
            : `Comparaison disponible après ${TREND_WEEKS} semaines de suivi.`}
        </Text>
        <BarChart
          data={trend.map((point) => ({ key: point.startKey, label: shortDate(point.startKey), value: Math.round(point.sets * 10) / 10 }))}
          maxValue={Math.max(...trend.map((point) => point.sets))}
          height={72}
          minSlots={TREND_WEEKS}
          showValues
          formatValue={formatSets}
        />
      </View>

      <View style={styles.section}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>Dernière séance</Text>
        <Text style={[typography.body, { color: colors.subtleText }]}>
          {lastSession
            ? `${formatRelativeDay(parseLocalDateKey(lastSession.dateKey).toISOString())} · ${pluralize(lastSession.sets, 'série')}${lastSession.role === 'secondary' ? ' en muscle secondaire' : ''}`
            : 'Jamais travaillé dans votre historique'}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>Exercices de la période</Text>
        {volume.exercises.length === 0 ? (
          <Text style={[typography.body, { color: colors.subtleText }]}>Aucun sur cette période</Text>
        ) : (
          volume.exercises.map((exercise) => (
            <View key={exercise.key} style={styles.exercise}>
              <Text style={[typography.body, styles.flex, { color: colors.text }]} numberOfLines={2}>
                {exercise.name}
              </Text>
              <Text style={[typography.caption, { color: colors.subtleText }]}>
                {pluralize(exercise.sets, 'série')} · {exercise.role === 'primary' ? 'principal' : 'secondaire'}
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>Cible par semaine</Text>
        <TargetEditor group={shown} target={target} onChange={(next) => onTargetChange(shown, next)} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  dot: { width: 12, height: 12, borderRadius: 6 },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
