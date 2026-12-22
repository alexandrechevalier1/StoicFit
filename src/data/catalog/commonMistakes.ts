import type { MovementFamily } from '../../models';

/**
 * Erreurs fréquentes par famille de mouvement.
 * La base d'origine n'en fournit pas : ces textes sont propres à StoicFit et volontairement
 * limités à des consignes valables pour tous les exercices de la famille.
 */
export const COMMON_MISTAKES: Record<MovementFamily, string[]> = {
  SQ: ['Laisser les genoux rentrer vers l’intérieur.', 'Arrondir le bas du dos en bas du mouvement.', 'Décoller les talons du sol.'],
  LU: ['Laisser le genou avant partir vers l’intérieur.', 'Pousser surtout avec la jambe arrière.', 'Pencher ou tordre le buste pour garder l’équilibre.'],
  HI: ['Arrondir le dos au lieu de plier les hanches.', 'Éloigner la charge du corps.', 'Se cambrer en arrière en fin de mouvement.'],
  HT: ['Cambrer le bas du dos au lieu de serrer les fessiers.', 'Raccourcir le mouvement en haut.', 'Utiliser l’élan plutôt que la contraction.'],
  LP: ['Décoller le bassin du dossier en bas.', 'Verrouiller brusquement les genoux.', 'Mettre trop lourd et réduire l’amplitude.'],
  LE: ['Lancer la charge avec de l’élan.', 'Laisser retomber la charge.', 'Décoller le bassin ou bouger le buste.'],
  LC: ['Décoller ou basculer les hanches pour s’aider.', 'Relâcher trop vite au retour.', 'Ne faire que la moitié de l’amplitude.'],
  CA: ['Rebondir en bas du mouvement.', 'Ne pas monter ni descendre complètement.', 'Aller trop vite, sans marquer d’arrêt en haut.'],
  AD: ['Donner de l’élan avec le buste.', 'Relâcher la tension au retour.', 'Forcer l’amplitude au-delà du confort.'],
  HP: ['Ouvrir les coudes à angle droit du buste.', 'Relâcher les omoplates pendant la poussée.', 'Faire rebondir la charge ou écourter la descente.'],
  PS: ['Laisser le bassin s’affaisser ou monter.', 'Ouvrir les coudes à angle droit du buste.', 'Ne descendre qu’à moitié.'],
  DI: ['Descendre trop bas, jusqu’à la gêne à l’épaule.', 'Laisser les épaules monter vers les oreilles.', 'Balancer le corps pour remonter.'],
  FL: ['Plier les coudes et transformer le geste en développé.', 'Descendre trop bas, jusqu’à la gêne à l’épaule.', 'Prendre trop lourd et perdre le contrôle.'],
  VP: ['Cambrer le bas du dos pour finir la poussée.', 'Pousser la charge vers l’avant.', 'S’aider involontairement des jambes.'],
  LR: ['Balancer le buste pour lancer la charge.', 'Hausser les épaules vers les oreilles.', 'Laisser retomber les bras.'],
  RD: ['Tirer avec le dos en serrant trop les omoplates.', 'Donner de l’élan avec le buste.', 'Prendre trop lourd et raccourcir le geste.'],
  RO: ['Décoller ou bouger le coude.', 'Prendre trop lourd.', 'Aller vite au lieu de contrôler le retour.'],
  PU: ['Tirer avec les bras sans abaisser les épaules.', 'Balancer le corps.', 'Ne pas tendre les bras entre les répétitions.'],
  RW: ['Arrondir le dos.', 'Donner de l’élan avec le buste.', 'Hausser les épaules au lieu de serrer les omoplates.'],
  PO: ['Plier les coudes pendant le mouvement.', 'Cambrer le bas du dos.', 'Forcer l’étirement de l’épaule.'],
  SH: ['Faire rouler les épaules.', 'Plier les coudes pour tirer.', 'Mettre trop lourd et raccourcir le geste.'],
  BI: ['Balancer le buste.', 'Avancer les coudes pour monter la charge.', 'Laisser retomber la charge.'],
  TR: ['Écarter ou déplacer les coudes.', 'Compenser avec les épaules.', 'Ne pas tendre complètement les bras.'],
  WR: ['Bouger tout l’avant-bras.', 'Prendre trop lourd et réduire l’amplitude.', 'Aller trop vite.'],
  NE: ['Mettre trop de charge ou de force dès le début.', 'Faire des mouvements brusques.', 'Continuer malgré une douleur ou des vertiges.'],
  CR: ['Tirer sur la nuque avec les mains.', 'Donner de l’élan.', 'Bloquer sa respiration.'],
  LG: ['Balancer les jambes.', 'Creuser le bas du dos à la descente.', 'Laisser retomber les jambes.'],
  PL: ['Laisser le bassin s’affaisser ou monter.', 'Bloquer sa respiration.', 'Continuer alors que la position n’est plus tenue.'],
  TW: ['Tourner avec de l’élan.', 'Bouger les bras sans faire travailler le tronc.', 'Arrondir le dos.'],
  BE: ['Remonter trop haut en cambrant.', 'Arrondir le dos sous la charge.', 'Aller trop vite.'],
  OL: ['Tirer avec les bras avant d’avoir poussé avec les jambes.', 'Éloigner la charge du corps.', 'Alourdir avant de maîtriser la technique.'],
  JU: ['Atterrir jambes raides ou genoux vers l’intérieur.', 'Enchaîner les sauts en étant trop fatigué.', 'Choisir une hauteur ou une distance trop grande.'],
  TH: ['Lancer uniquement avec les bras.', 'Arrondir le dos en ramassant le ballon.', 'Lancer sans vérifier l’espace autour de soi.'],
  CY: ['Arrondir le dos au moment de soulever.', 'Faire de trop grands pas sous charge.', 'Bloquer sa respiration pendant le déplacement.'],
  SW: ['Lever la charge avec les bras au lieu des hanches.', 'Arrondir le dos.', 'Perdre le contrôle de la charge au retour.'],
  CO: ['Partir trop vite.', 'Se crisper au niveau des épaules.', 'Augmenter la durée ou l’intensité trop rapidement.'],
  FB: ['Brûler les étapes du mouvement.', 'Quitter la charge des yeux ou plier le bras.', 'Alourdir avant de maîtriser le geste.'],
};
