import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, ChipSelect, EmptyState, LinkRow, ScreenHeader, Segmented } from '../components/ui';
import { LEVEL_LABELS } from '../data/catalog/labels';
import { FOCUS_LABELS, type Focus } from '../domain/coach/generator';
import { PROGRAM_WEEKS } from '../domain/coach/progression';
import { OBJECTIVE_LABELS } from '../domain/volumeTargets';
import type { SeancesStackParamList } from '../navigation/RootNavigator';
import { useCoachStore } from '../store/coachStore';
import { useTrainingSettingsStore } from '../store/trainingSettingsStore';
import { useThemeColors } from '../theme/useThemeColors';
import { radius, SCREEN_PADDING, spacing, typography } from '../theme/tokens';
import { SESSION_MINUTES } from './CoachSettingsScreen';

type Props = NativeStackScreenProps<SeancesStackParamList, 'Coach'>;
type Kind = 'session' | 'program';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'session', label: 'Une séance' },
  { value: 'program', label: 'Un programme' },
];
const FOCUSES = Object.keys(FOCUS_LABELS) as Focus[];

/** Point de départ du coach : que veut-on générer ? */
export default function CoachScreen({ navigation }: Props) {
  const colors = useThemeColors();
  const answers = useCoachStore((state) => state.answers);
  const { level, objective } = useTrainingSettingsStore();
  const [kind, setKind] = useState<Kind>('session');
  const [focus, setFocus] = useState<Focus>('auto');
  const [weeks, setWeeks] = useState(PROGRAM_WEEKS[0]);
  // Tant que rien n'est choisi ici, on suit la durée du questionnaire.
  const [customMinutes, setCustomMinutes] = useState<number | null>(null);
  const openSettings = () => navigation.navigate('CoachSettings');

  if (!answers || !level || !objective) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Coach" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="sparkles-outline"
          title="Faisons connaissance"
          message="Quelques questions sur votre matériel, votre temps et vos objectifs, et le coach prépare vos séances. Tout reste sur votre téléphone."
          actionLabel="Répondre au questionnaire"
          onAction={openSettings}
        />
      </View>
    );
  }

  const minutes = customMinutes ?? answers.minutes;
  const handleGenerate = () =>
    navigation.navigate('CoachPlan', kind === 'session' ? { kind, focus, minutes } : { kind, weeks, minutes });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Coach" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinkRow
          icon="person-outline"
          title="Mon questionnaire"
          subtitle={`${LEVEL_LABELS[level]} · ${OBJECTIVE_LABELS[objective]} · ${answers.daysPerWeek} j/semaine`}
          onPress={openSettings}
        />
        <Segmented options={KINDS} value={kind} onChange={setKind} />

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          {kind === 'session' ? (
            <ChipSelect
              title="Zone à travailler"
              hint={
                focus === 'auto'
                  ? 'Automatique : le coach comble vos manques et laisse au repos ce qui a travaillé hier.'
                  : undefined
              }
              options={FOCUSES}
              getLabel={(value) => FOCUS_LABELS[value]}
              selected={[focus]}
              onPress={setFocus}
            />
          ) : (
            <ChipSelect
              title="Durée du programme"
              hint="Avec une semaine plus légère en fin de bloc, pour récupérer."
              options={PROGRAM_WEEKS}
              getLabel={(value) => `${value} semaines`}
              selected={[weeks]}
              onPress={setWeeks}
            />
          )}
          <ChipSelect
            title={kind === 'session' ? 'Temps disponible' : 'Temps par séance'}
            options={SESSION_MINUTES}
            getLabel={(value) => `${value} min`}
            selected={[minutes]}
            onPress={setCustomMinutes}
          />
        </View>

        <Button
          label={kind === 'session' ? 'Créer ma séance' : 'Créer mon programme'}
          icon="sparkles-outline"
          onPress={handleGenerate}
        />
        <Text style={[typography.caption, styles.centered, { color: colors.subtleText }]}>
          Vous pourrez tout modifier avant d’enregistrer.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xxl, gap: spacing.md },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.lg },
  centered: { textAlign: 'center' },
});
