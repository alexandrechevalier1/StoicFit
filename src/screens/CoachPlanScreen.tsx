import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StackActions } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import ExerciseRow from '../components/exercise/ExerciseRow';
import { Button, Chip, EmptyState, ScreenHeader, Sheet, Thumbnail } from '../components/ui';
import { getCatalogExercise } from '../data/catalog';
import {
  generateProgram,
  generateSession,
  listReplacements,
  replaceExercise,
  type CoachProgram,
  type CoachRequest,
} from '../domain/coach/generator';
import { suggestLoad } from '../domain/coach/loads';
import { estimateMinutes, shortenSession, validateSession, type SessionPlan } from '../domain/coach/plan';
import { COACH_PROGRAM_ID, toProgram, toSeance } from '../domain/coach/toProgram';
import { useCoachRequest } from '../hooks/useCoachRequest';
import { getExerciseThumbnail } from '../media/exerciseMedia';
import type { CoachPlanParams, SeancesStackParamList } from '../navigation/RootNavigator';
import { useCoachStore } from '../store/coachStore';
import { useProgramStore } from '../store/programStore';
import { useThemeColors } from '../theme/useThemeColors';
import { radius, SCREEN_PADDING, spacing, typography } from '../theme/tokens';
import { formatPrescription, formatRest } from '../utils/format';
import { formatSuggestion } from '../utils/formatPlan';
import { getLocalDateKey } from '../utils/nutritionDate';
import { SESSION_MINUTES } from './CoachSettingsScreen';

type Props = NativeStackScreenProps<SeancesStackParamList, 'CoachPlan'>;

/** Une séance seule est traitée comme un programme d'un jour, sans semaines. */
function generate(params: CoachPlanParams, request: CoachRequest): CoachProgram {
  const plan: CoachProgram =
    params.kind === 'program'
      ? generateProgram(request, params.weeks)
      : (({ session, notes }) => ({ sessions: [session], weeks: [], notes }))(generateSession(request, params.focus));
  // Dernier filet : rien d'incohérent ne doit s'afficher.
  return { ...plan, sessions: plan.sessions.filter((session) => validateSession(session, request).length === 0) };
}

/** Proposition du coach, modifiable avant enregistrement. */
export default function CoachPlanScreen({ route, navigation }: Props) {
  const { params } = route;
  const colors = useThemeColors();
  const [seed, setSeed] = useState(0);
  const request = useCoachRequest(params.minutes, seed);
  const [plan, setPlan] = useState(() => generate(params, request));
  const [dayIndex, setDayIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const avoidExercise = useCoachStore((state) => state.avoidExercise);
  const { programs, addProgram, addSeance } = useProgramStore();

  const session = plan.sessions[Math.min(dayIndex, plan.sessions.length - 1)] as SessionPlan | undefined;
  const minutes = session ? estimateMinutes(session) : 0;
  const replacements = useMemo(
    () => (session && selectedId ? listReplacements(session, selectedId, request) : []),
    [session, selectedId, request]
  );
  const selected = getCatalogExercise(selectedId ?? undefined);

  const updateSession = (next: SessionPlan) =>
    setPlan((current) => ({ ...current, sessions: current.sessions.map((item) => (item === session ? next : item)) }));

  const handleRegenerate = () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setPlan(generate(params, { ...request, seed: nextSeed }));
  };

  const handleReplace = (nextId: string) => {
    const next = session && selectedId ? replaceExercise(session, selectedId, nextId, request) : undefined;
    if (next) updateSession(next);
    setSelectedId(null);
  };

  const handleRemove = () => {
    if (session) updateSession({ ...session, exercises: session.exercises.filter((item) => item.catalogId !== selectedId) });
    setSelectedId(null);
  };

  /** Exclu partout : les autres jours du programme sont aussi mis à jour. */
  const handleAvoid = () => {
    if (!selectedId) return;
    avoidExercise(selectedId);
    const nextRequest = { ...request, avoidedIds: [...request.avoidedIds, selectedId] };
    setPlan((current) => ({
      ...current,
      sessions: current.sessions.map((item) => {
        if (!item.exercises.some(({ catalogId }) => catalogId === selectedId)) return item;
        const [best] = listReplacements(item, selectedId, nextRequest, 1);
        return (
          (best && replaceExercise(item, selectedId, best.id, nextRequest)) ?? {
            ...item,
            exercises: item.exercises.filter(({ catalogId }) => catalogId !== selectedId),
          }
        );
      }),
    }));
    setSelectedId(null);
  };

  const handleSave = () => {
    const now = new Date();
    if (params.kind === 'program') {
      const program = toProgram(
        { ...plan, sessions: plan.sessions.filter((item) => item.exercises.length > 0) },
        now,
        getLocalDateKey(now)
      );
      addProgram(program);
      navigation.dispatch(StackActions.popToTop());
      navigation.navigate('SeancesList', { programId: program.id });
      return;
    }
    if (!session) return;
    const date = now.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const seance = toSeance(session, String(now.getTime()), now, `${session.name} · ${date}`);
    if (programs.some((program) => program.id === COACH_PROGRAM_ID)) addSeance(COACH_PROGRAM_ID, seance);
    else addProgram({ id: COACH_PROGRAM_ID, name: 'Séances du coach', seances: [seance] });
    navigation.dispatch(StackActions.popToTop());
    navigation.navigate('ExercisesList', { programId: COACH_PROGRAM_ID, seanceId: seance.id });
  };

  if (!session) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Proposition" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle-outline"
          title="Aucune séance possible"
          message={['Vos limites ne laissent aucun exercice disponible.', ...plan.notes].join(' ')}
          actionLabel="Modifier le questionnaire"
          onAction={() => navigation.replace('CoachSettings')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={params.kind === 'program' ? `${params.weeks} semaines` : session.name}
        subtitle={
          params.kind === 'program' ? `${plan.sessions.length} séances par semaine` : `Environ ${minutes} min`
        }
        onBack={() => navigation.goBack()}
        actions={<Button label="Régénérer" icon="refresh" variant="tinted" size="sm" onPress={handleRegenerate} />}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {plan.notes.length > 0 ? (
          <View style={[styles.notes, { backgroundColor: colors.card }]}>
            {plan.notes.map((note) => (
              <View key={note} style={styles.note}>
                <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                <Text style={[typography.caption, styles.flex, { color: colors.text }]}>{note}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {plan.sessions.length > 1 ? (
          <View style={styles.chips}>
            {plan.sessions.map((item, index) => (
              <Chip key={index} label={item.name} selected={item === session} onPress={() => setDayIndex(index)} />
            ))}
          </View>
        ) : null}

        <View style={styles.shorten}>
          <Text style={[typography.caption, { color: colors.subtleText }]}>
            {params.kind === 'program' ? `Environ ${minutes} min. ` : ''}Raccourcir à
          </Text>
          {SESSION_MINUTES.filter((value) => value < minutes).slice(-3).map((value) => (
            <Chip key={value} label={`${value} min`} onPress={() => updateSession(shortenSession(session, value))} />
          ))}
          {!SESSION_MINUTES.some((value) => value < minutes) ? (
            <Text style={[typography.caption, { color: colors.subtleText }]}>: déjà au plus court</Text>
          ) : null}
        </View>

        {session.exercises.map(({ catalogId, prescription }) => {
          const exercise = getCatalogExercise(catalogId);
          const suggestion = suggestLoad(request.setLogs, catalogId, prescription, {
            todayKey: request.todayKey,
            maxLoads: request.maxLoads,
          });
          return (
            <Pressable
              key={catalogId}
              onPress={() => setSelectedId(catalogId)}
              accessibilityRole="button"
              accessibilityHint="Voir la fiche, remplacer ou retirer"
              style={({ pressed }) => [styles.exercise, { backgroundColor: colors.card }, pressed && { opacity: 0.7 }]}
            >
              <Thumbnail fallbackImage={getExerciseThumbnail(catalogId)} fallbackIcon="fitness-outline" />
              <View style={styles.flex}>
                <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
                  {exercise?.name}
                </Text>
                <Text style={[typography.caption, { color: colors.text }]}>
                  {formatPrescription(prescription)} · {formatSuggestion(suggestion)}
                </Text>
                <Text style={[typography.caption, { color: colors.subtleText }]}>
                  Repos {formatRest(prescription.restSeconds)}
                </Text>
              </View>
              <Ionicons name="swap-horizontal" size={20} color={colors.primary} />
            </Pressable>
          );
        })}
        {session.exercises.length === 0 ? (
          <Text style={[typography.body, styles.centered, { color: colors.subtleText }]}>
            Séance vide : régénérez-la pour repartir d’une proposition.
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <Button
          label={params.kind === 'program' ? 'Enregistrer ce programme' : 'Lancer la séance'}
          icon={params.kind === 'program' ? 'checkmark' : 'play'}
          onPress={handleSave}
          disabled={plan.sessions.every((item) => item.exercises.length === 0) || (params.kind === 'session' && session.exercises.length === 0)}
        />
      </View>

      <Sheet visible={selectedId !== null} onClose={() => setSelectedId(null)} title={selected?.name ?? ''}>
        <Button
          label="Voir la fiche"
          icon="book-outline"
          variant="tinted"
          onPress={() => {
            if (selectedId) navigation.navigate('ExerciseInfo', { catalogId: selectedId });
            setSelectedId(null);
          }}
        />
        <Text style={[typography.captionStrong, { color: colors.subtleText }]}>Remplacer par</Text>
        {replacements.length === 0 ? (
          <Text style={[typography.caption, { color: colors.subtleText }]}>
            Aucun équivalent avec votre matériel et le temps disponible.
          </Text>
        ) : (
          replacements.map(({ id, exercise }) => (
            <View key={id} style={[styles.replacement, { borderColor: colors.border }]}>
              <ExerciseRow exercise={exercise} onPress={() => handleReplace(id)} />
            </View>
          ))
        )}
        <Button label="Retirer de la séance" icon="remove-circle-outline" variant="plain" onPress={handleRemove} />
        <Button label="Ne plus jamais proposer" icon="ban-outline" variant="plain" tone="danger" onPress={handleAvoid} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.xl, gap: spacing.md },
  notes: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  note: { flexDirection: 'row', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  shorten: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  replacement: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  footer: { padding: SCREEN_PADDING, borderTopWidth: StyleSheet.hairlineWidth },
  centered: { textAlign: 'center' },
});
