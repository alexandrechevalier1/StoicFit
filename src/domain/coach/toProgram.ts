import type { Program, Seance } from '../../models';
import { getCatalogExercise } from '../../data/catalog';
import type { CoachProgram } from './generator';
import type { SessionPlan } from './plan';

/** Programme qui regroupe les séances générées à l'unité. */
export const COACH_PROGRAM_ID = 'coach-sessions';

export function toSeance(session: SessionPlan, id: string, now: Date, name = session.name): Seance {
  return {
    id,
    name,
    date: now.toISOString(),
    exercises: session.exercises.flatMap(({ catalogId, prescription }, index) => {
      const exercise = getCatalogExercise(catalogId);
      return exercise ? [{ id: `${id}-${index}`, name: exercise.name, catalogId, prescription }] : [];
    }),
  };
}

export function toProgram({ sessions, weeks }: CoachProgram, now: Date, startDateKey: string): Program {
  const id = String(now.getTime());
  return {
    id,
    name: `Programme ${weeks.length} semaines`,
    subtitle: `${sessions.length} ${sessions.length > 1 ? 'jours' : 'jour'} par semaine`,
    seances: sessions.map((session, index) => toSeance(session, `${id}-${index}`, now)),
    plan: { startDateKey, weeks },
  };
}
