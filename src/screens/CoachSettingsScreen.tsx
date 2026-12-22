import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Chip, ChipSelect, ScreenHeader } from '../components/ui';
import { getCatalogExercise } from '../data/catalog';
import { LEVEL_LABELS, LEVELS } from '../data/catalog/labels';
import {
  BODY_AREA_LABELS,
  BODY_AREAS,
  GEAR_GROUPS,
  GEAR_LABELS,
  GEAR_PRESETS,
  MAX_LOAD_LABELS,
  type LoadedGear,
} from '../domain/coach/constraints';
import { COACH_POOL } from '../domain/coach/pool';
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS } from '../domain/muscleGroups';
import { OBJECTIVE_LABELS, type TrainingObjective } from '../domain/volumeTargets';
import type { SeancesStackParamList } from '../navigation/RootNavigator';
import { DEFAULT_ANSWERS, useCoachStore, type CoachAnswers } from '../store/coachStore';
import { useProfileStore } from '../store/profileStore';
import { useTrainingSettingsStore } from '../store/trainingSettingsStore';
import { useThemeColors } from '../theme/useThemeColors';
import { radius, SCREEN_PADDING, spacing, typography } from '../theme/tokens';
import { parseDecimal, toDecimalInput } from '../utils/number';
import { normalizeText } from '../utils/text';

type Props = NativeStackScreenProps<SeancesStackParamList, 'CoachSettings'>;

export const SESSION_MINUTES = [20, 30, 45, 60, 75, 90];
const DAYS = [1, 2, 3, 4, 5, 6];
const MAX_PRIORITIES = 3;
const MAX_RESULTS = 6;
const OBJECTIVES = Object.keys(OBJECTIVE_LABELS) as TrainingObjective[];
const LOADED_GEAR = Object.keys(MAX_LOAD_LABELS) as LoadedGear[];

const toggle = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

/** Questionnaire du coach, modifiable à tout moment. Rien n'est enregistré avant validation. */
export default function CoachSettingsScreen({ navigation }: Props) {
  const colors = useThemeColors();
  const savedAnswers = useCoachStore((state) => state.answers);
  const setAnswers = useCoachStore((state) => state.setAnswers);
  const plannedDays = useProfileStore((state) => state.profile?.trainingFrequencyPerWeek);
  const settings = useTrainingSettingsStore();
  const [level, setLevel] = useState(settings.level);
  const [objective, setObjective] = useState(settings.objective);
  const [draft, setDraft] = useState<CoachAnswers>(
    () =>
      savedAnswers ?? {
        ...DEFAULT_ANSWERS,
        daysPerWeek: plannedDays ? Math.min(6, Math.max(1, plannedDays)) : DEFAULT_ANSWERS.daysPerWeek,
      }
  );
  const [loadInputs, setLoadInputs] = useState<Record<LoadedGear, string>>(
    () =>
      Object.fromEntries(
        LOADED_GEAR.map((gear) => [gear, toDecimalInput(draft.maxLoads[gear] ?? NaN)])
      ) as Record<LoadedGear, string>
  );
  const [query, setQuery] = useState('');
  const update = (changes: Partial<CoachAnswers>) => setDraft((current) => ({ ...current, ...changes }));

  const hasGear = (gear: LoadedGear) => draft.gear.includes(gear) || (gear === 'barbell' && draft.gear.includes('ezBar'));
  const results = useMemo(() => {
    const words = normalizeText(query).split(' ').filter(Boolean);
    if (words.length === 0) return [];
    return COACH_POOL.filter(
      ({ id, exercise }) => !draft.avoidedIds.includes(id) && words.every((word) => normalizeText(exercise.name).includes(word))
    ).slice(0, MAX_RESULTS);
  }, [query, draft.avoidedIds]);

  const isPreset = (gear: readonly string[]) =>
    gear.length === draft.gear.length && draft.gear.every((item) => gear.includes(item));

  const handleSave = () => {
    if (!level || !objective) return;
    settings.setLevel(level);
    settings.setObjective(objective);
    const maxLoads = Object.fromEntries(
      LOADED_GEAR.map((gear) => [gear, parseDecimal(loadInputs[gear])]).filter(
        ([gear, value]) => hasGear(gear as LoadedGear) && (value as number) > 0
      )
    );
    setAnswers({ ...draft, maxLoads });
    navigation.goBack();
  };

  const inputStyle = [typography.body, styles.input, { color: colors.text, backgroundColor: colors.cardMuted }];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Questionnaire" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Card title="Vous">
          <ChipSelect
            title="Niveau en musculation"
            options={LEVELS}
            getLabel={(value) => LEVEL_LABELS[value]}
            selected={level ? [level] : []}
            onPress={setLevel}
          />
          <ChipSelect
            title="Objectif"
            options={OBJECTIVES}
            getLabel={(value) => OBJECTIVE_LABELS[value]}
            selected={objective ? [objective] : []}
            onPress={setObjective}
          />
          <ChipSelect
            title="Jours par semaine"
            options={DAYS}
            getLabel={String}
            selected={[draft.daysPerWeek]}
            onPress={(daysPerWeek) => update({ daysPerWeek })}
          />
          <ChipSelect
            title="Durée d’une séance"
            options={SESSION_MINUTES}
            getLabel={(value) => `${value} min`}
            selected={[draft.minutes]}
            onPress={(minutes) => update({ minutes })}
          />
        </Card>

        <Card title="Matériel disponible" caption="Le coach n’utilisera rien d’autre. Partez d’un modèle, puis ajustez.">
          <View style={styles.chips}>
            {GEAR_PRESETS.map((preset) => (
              <Chip
                key={preset.label}
                label={preset.label}
                selected={isPreset(preset.gear)}
                onPress={() => update({ gear: [...preset.gear] })}
              />
            ))}
          </View>
          {GEAR_GROUPS.map((group) => (
            <ChipSelect
              key={group.title}
              title={group.title}
              options={group.gear}
              getLabel={(gear) => GEAR_LABELS[gear]}
              selected={draft.gear}
              onPress={(gear) => update({ gear: toggle(draft.gear, gear) })}
            />
          ))}
          {LOADED_GEAR.some(hasGear) ? (
            <View style={styles.group}>
              <Text style={[typography.captionStrong, { color: colors.subtleText }]}>Charges maximales, en kg</Text>
              <Text style={[typography.caption, { color: colors.subtleText }]}>
                Facultatif. Utile à la maison ; laissez vide en salle.
              </Text>
              {LOADED_GEAR.filter(hasGear).map((gear) => (
                <View key={gear} style={styles.loadRow}>
                  <Text style={[typography.body, styles.flex, { color: colors.text }]}>{MAX_LOAD_LABELS[gear]}</Text>
                  <TextInput
                    style={[inputStyle, styles.loadInput]}
                    value={loadInputs[gear]}
                    onChangeText={(text) => setLoadInputs((current) => ({ ...current, [gear]: text }))}
                    keyboardType="decimal-pad"
                    placeholder="–"
                    placeholderTextColor={colors.subtleText}
                    maxLength={6}
                    accessibilityLabel={`Charge maximale, ${MAX_LOAD_LABELS[gear]}`}
                  />
                </View>
              ))}
            </View>
          ) : null}
        </Card>

        <Card title="Priorités" caption={`Jusqu’à ${MAX_PRIORITIES} muscles à développer davantage. Facultatif.`}>
          <View style={styles.chips}>
            {MUSCLE_GROUP_IDS.filter((group) => group !== 'neck').map((group) => (
              <Chip
                key={group}
                label={MUSCLE_GROUPS[group].label}
                selected={draft.priorityGroups.includes(group)}
                onPress={() => update({ priorityGroups: toggle(draft.priorityGroups, group).slice(-MAX_PRIORITIES) })}
              />
            ))}
          </View>
        </Card>

        <Card
          title="Gênes ou blessures"
          caption="Les exercices qui sollicitent ces zones seront écartés. Ce n’est pas un avis médical : en cas de douleur, consultez un médecin ou un kinésithérapeute."
        >
          <View style={styles.chips}>
            {BODY_AREAS.map((area) => (
              <Chip
                key={area}
                label={BODY_AREA_LABELS[area]}
                selected={draft.discomforts.includes(area)}
                onPress={() => update({ discomforts: toggle(draft.discomforts, area) })}
              />
            ))}
          </View>
        </Card>

        <Card title="Exercices à éviter" caption="Ils ne seront jamais proposés. Facultatif.">
          {draft.avoidedIds.length > 0 ? (
            <View style={styles.chips}>
              {draft.avoidedIds.map((id) => (
                <Chip
                  key={id}
                  label={getCatalogExercise(id)?.name ?? id}
                  icon="close"
                  selected
                  onPress={() => update({ avoidedIds: draft.avoidedIds.filter((item) => item !== id) })}
                />
              ))}
            </View>
          ) : null}
          <TextInput
            style={inputStyle}
            value={query}
            onChangeText={setQuery}
            placeholder="Chercher un exercice à exclure"
            placeholderTextColor={colors.subtleText}
            autoCorrect={false}
          />
          {results.length > 0 ? (
            <View style={styles.chips}>
              {results.map(({ id, exercise }) => (
                <Chip
                  key={id}
                  label={exercise.name}
                  icon="add"
                  onPress={() => {
                    update({ avoidedIds: [...draft.avoidedIds, id] });
                    setQuery('');
                  }}
                />
              ))}
            </View>
          ) : query.trim() ? (
            <Text style={[typography.caption, { color: colors.subtleText }]}>
              Aucun exercice du coach ne porte ce nom : il ne sera donc pas proposé.
            </Text>
          ) : null}
        </Card>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        {!level || !objective ? (
          <Text style={[typography.caption, styles.centered, { color: colors.subtleText }]}>
            Choisissez votre niveau et votre objectif pour continuer.
          </Text>
        ) : null}
        <Button label="Enregistrer" icon="checkmark" onPress={handleSave} disabled={!level || !objective} />
      </View>
    </View>
  );
}

function Card({ title, caption, children }: { title: string; caption?: string; children: React.ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.cardHeader}>
        <Text style={[typography.headline, { color: colors.text }]}>{title}</Text>
        {caption ? <Text style={[typography.caption, { color: colors.subtleText }]}>{caption}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xl, gap: spacing.md },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.lg },
  cardHeader: { gap: 2 },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: { borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: 44 },
  loadRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  loadInput: { width: 88, textAlign: 'center' },
  footer: { padding: SCREEN_PADDING, gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  centered: { textAlign: 'center' },
});
