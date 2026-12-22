import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { MAX_IMPROVEMENTS, type ImprovementKind, type ImprovementReport } from '../../domain/improvements';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, spacing, typography } from '../../theme/tokens';
import type { IconName } from '../ui';
import SectionCard from './SectionCard';

const ICONS: Record<ImprovementKind, IconName> = {
  loadJump: 'warning-outline',
  volumeJump: 'warning-outline',
  neglected: 'body-outline',
  pushPull: 'swap-horizontal-outline',
  upperLower: 'swap-vertical-outline',
  farFromFailure: 'speedometer-outline',
  stagnation: 'pause-circle-outline',
  frequency: 'calendar-outline',
};

/** Les priorités du moment, chacune avec un constat chiffré, une raison et une action. */
export default function ImprovementsCard({ report }: { report: ImprovementReport }) {
  const colors = useThemeColors();

  return (
    <SectionCard title="À améliorer" caption={`${MAX_IMPROVEMENTS} priorités au maximum, d’après les 4 dernières semaines`}>
      {report.status === 'insufficient' ? (
        <Text style={[typography.body, { color: colors.subtleText }]}>{report.message}</Text>
      ) : (
        <>
          {report.improvements.length === 0 ? (
            <Text style={[typography.body, { color: colors.text }]}>
              Rien à signaler avec les données disponibles : continuez comme ça.
            </Text>
          ) : null}
          {report.improvements.map((item, index) => (
            <View
              key={item.kind}
              style={[
                styles.item,
                index > 0 && [styles.bordered, { borderTopColor: colors.border }],
              ]}
            >
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name={ICONS[item.kind]} size={18} color={colors.primary} />
              </View>
              <View style={styles.body}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{item.title}</Text>
                <Text style={[typography.caption, styles.line, { color: colors.text }]}>{item.fact}</Text>
                <Text style={[typography.caption, styles.line, { color: colors.subtleText }]}>{item.reason}</Text>
                <Text style={[typography.caption, styles.line, { color: colors.text }]}>
                  <Text style={typography.captionStrong}>À faire : </Text>
                  {item.action}
                </Text>
              </View>
            </View>
          ))}
          {report.notes.map((note) => (
            <View key={note} style={[styles.note, { backgroundColor: colors.cardMuted }]}>
              <Ionicons name="information-circle-outline" size={16} color={colors.subtleText} />
              <Text style={[typography.caption, styles.flex, { color: colors.subtleText }]}>{note}</Text>
            </View>
          ))}
        </>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  item: { flexDirection: 'row', gap: spacing.md },
  bordered: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: spacing.xs },
  line: { lineHeight: 19 },
  note: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
});
