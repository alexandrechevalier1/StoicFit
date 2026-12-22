import type { LoadSuggestion } from '../domain/coach/loads';
import { getCurrentWeek } from '../domain/coach/progression';
import type { TodayPlan } from '../domain/coach/today';
import type { ProgramPlan } from '../models';
import { formatPrescription, formatWeight } from './format';
import { getLocalDateKey } from './nutritionDate';

/** « Semaine 2 sur 6 », « Semaine 4 sur 4 · allégée », « Programme terminé ». */
export function formatCurrentWeek(plan: ProgramPlan | undefined): string | undefined {
  const current = getCurrentWeek(plan, getLocalDateKey());
  if (!current) return undefined;
  if (current.isFinished) return 'Programme terminé';
  return `Semaine ${current.number} sur ${current.total}${current.week.isDeload ? ' · allégée' : ''}`;
}

/** Charge en quelques mots : « 62,5 kg », « poids du corps », « charge à trouver ». */
export function formatSuggestion(suggestion: LoadSuggestion): string {
  switch (suggestion.kind) {
    case 'weight':
      return `${formatWeight(suggestion.weightKg)} kg`;
    case 'bodyweight':
      return 'poids du corps';
    case 'unknown':
      return 'charge à trouver';
  }
}

export const describeTodayPlan = ({ prescription, suggestion }: TodayPlan) =>
  `${formatPrescription(prescription)} · ${formatSuggestion(suggestion)}`;
