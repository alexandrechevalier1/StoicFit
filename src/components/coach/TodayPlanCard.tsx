import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { TodayPlan } from '../../domain/coach/today';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, spacing, typography } from '../../theme/tokens';
import { formatPrescription, formatRest } from '../../utils/format';
import { formatSuggestion } from '../../utils/formatPlan';

/** Consigne du coach pour l'exercice du jour. */
export default function TodayPlanCard({ plan: { prescription, suggestion } }: { plan: TodayPlan }) {
  const colors = useThemeColors();
  const advice =
    suggestion.kind === 'unknown'
      ? `Commencez léger et montez jusqu’à garder ${prescription.rir} reps en réserve sur la dernière série.`
      : suggestion.kind === 'weight' && suggestion.isCapped
        ? 'Votre charge maximale est atteinte : on compense avec plus de répétitions.'
        : suggestion.kind === 'weight'
          ? 'Charge calculée d’après vos dernières séances. Ajustez-la selon votre forme du jour.'
          : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.primarySoft }]}>
      <Ionicons name="flag-outline" size={20} color={colors.primary} />
      <View style={styles.body}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{formatPrescription(prescription)}</Text>
        <Text style={[typography.caption, { color: colors.text }]}>
          Prévu : {formatSuggestion(suggestion)} · repos {formatRest(prescription.restSeconds)}
        </Text>
        {advice ? <Text style={[typography.caption, { color: colors.subtleText }]}>{advice}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, borderRadius: radius.lg, padding: spacing.lg },
  body: { flex: 1, gap: spacing.xs },
});
