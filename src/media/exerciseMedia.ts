import type { ImageSourcePropType } from 'react-native';
import { BUNDLED_FRAMES } from './bundledFrames.generated';

/**
 * Média d'exécution d'un exercice.
 * `frames` : images de départ et d'arrivée, enchaînées en fondu.
 * `animated` : GIF ou WebP animé, lu tel quel (aucune source branchée pour l'instant).
 * Une future source vidéo ajoutera son propre `kind`, rendu dans ExerciseAnimation.
 */
export type ExerciseMedia =
  | { kind: 'frames'; start: ImageSourcePropType; end: ImageSourcePropType }
  | { kind: 'animated'; source: ImageSourcePropType };

export interface ExerciseMediaSource {
  get: (catalogId: string) => ExerciseMedia | undefined;
}

const bundledFramesSource: ExerciseMediaSource = {
  get: (catalogId) => {
    const load = Object.hasOwn(BUNDLED_FRAMES, catalogId) ? BUNDLED_FRAMES[catalogId] : undefined;
    if (!load) return undefined;
    const [start, end] = load();
    return { kind: 'frames', start, end };
  },
};

/** Sources par ordre de préférence : en ajouter une ici suffit pour changer de médias. */
const SOURCES: ExerciseMediaSource[] = [bundledFramesSource];

export function getExerciseMedia(catalogId: string): ExerciseMedia | undefined {
  for (const source of SOURCES) {
    const media = source.get(catalogId);
    if (media) return media;
  }
  return undefined;
}

/** Image fixe pour les listes. */
export function getExerciseThumbnail(catalogId: string | undefined): ImageSourcePropType | undefined {
  const media = catalogId === undefined ? undefined : getExerciseMedia(catalogId);
  if (!media) return undefined;
  return media.kind === 'frames' ? media.start : media.source;
}
