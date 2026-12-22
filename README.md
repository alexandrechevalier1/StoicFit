# StoicFit

StoicFit est une application mobile de suivi de musculation et de nutrition. Elle permet d'organiser ses programmes d'entraînement, de suivre ses exercices et ses séries, puis de consulter ses statistiques et records personnels. Un module Nutrition sert à enregistrer les repas, les macros et l'hydratation.

Les données de séances et de nutrition sont sauvegardées localement sur l'appareil avec AsyncStorage. Elles restent disponibles après la fermeture et le redémarrage de l'application, mais ne sont pas synchronisées entre appareils ni sauvegardées sur un compte cloud.

## Technologies

- React Native avec Expo SDK 54
- TypeScript
- React Navigation
- Zustand pour l'état de l'application
- AsyncStorage pour la persistance locale

## Prérequis

- Node.js (version LTS recommandée)
- npm
- Expo Go sur un téléphone pour tester l'application, ou un émulateur Android/iOS configuré

## Installation

À la racine du projet, installe les dépendances:

```bash
npm ci
```

## Lancer avec Expo Go

Démarre le serveur de développement:

```bash
npx expo start
```

Scanne ensuite le QR code affiché dans le terminal avec Expo Go sur Android. Sur iPhone, scanne-le avec l'appareil photo puis ouvre le lien dans Expo Go. Le téléphone et l'ordinateur doivent généralement être connectés au même réseau Wi-Fi.

Si le réseau local empêche la connexion, démarre Expo en mode tunnel:

```bash
npx expo start --tunnel
```

Le projet utilise Expo SDK 54. Si Expo Go installé sur le téléphone ne prend plus en charge cette version du SDK, utilise un émulateur ou crée un development build compatible avec le projet.

## Autres commandes

```bash
npm start          # Démarrer Expo
npm run android    # Compiler et lancer sur un émulateur/appareil Android configuré
npm run ios        # Compiler et lancer sur un simulateur iOS (macOS requis)
npm run web        # Démarrer la version web
```

## Vérifications

```bash
npm run typecheck  # Types TypeScript
npm run lint       # ESLint
npm test           # Tests Jest
```

## Bibliothèque d'exercices

Le catalogue (776 exercices) est généré par `scripts/catalog/build.mjs` à partir de free-exercise-db et des textes français de `scripts/catalog/fr/`. Les images ne sont pas dans le dépôt, car leurs droits ne sont pas établis : voir `CREDITS.md`. Pour changer de source de médias, voir `src/media/exerciseMedia.ts`.

Pour vider le cache Metro en cas de problème de chargement:

```bash
npx expo start --clear
```

## Générer un APK de test

Le profil EAS `preview` génère un APK Android distribuable en interne. Il faut être connecté à un compte Expo/EAS:

```bash
npx eas-cli login
npm run build:apk
```

Le lien de téléchargement apparaît dans la page du build EAS une fois la compilation terminée.

## Structure du projet

```text
src/
  components/   Composants réutilisables
  data/         Catalogue d'exercices
  models/       Types du domaine
  navigation/   Navigation entre les écrans
  screens/      Écrans de l'application
  store/        État et stockage local
  theme/        Couleurs et thème
  utils/        Fonctions de calcul
```

## Vérification TypeScript

```bash
npx tsc --noEmit
```
## Coach

Le coach crée une séance ou un programme de 4 à 8 semaines, sans connexion et sans IA. Le moteur est dans `src/domain/coach` :

- `constraints.ts` et `pool.ts` : matériel, zones sensibles et exercices que le coach peut proposer.
- `generator.ts` : choix des exercices selon les cibles de volume, les lacunes, la récupération et les priorités.
- `loads.ts` : charge conseillée d'après l'historique ; `progression.ts` : semaines et semaine allégée.
- `plan.ts` : durée estimée et `validateSession`, qui vérifie matériel, temps, gênes et exclusions avant tout affichage.

Les consignes sont enregistrées avec chaque exercice (`prescription`) et le calendrier avec le programme (`plan`). Ces champs sont facultatifs : les programmes créés à la main ne changent pas.

## Statistiques par muscle

L'écran **Profil → Statistiques détaillées → Muscles** calcule tout sur l'appareil, sans connexion :

- une série de travail compte 1 pour le muscle principal et 0,5 pour un muscle secondaire (réglable) ; échauffements, cardio et sauts sont exclus ;
- les cibles par défaut dépendent du niveau et de l'objectif. Ce sont des repères de départ, modifiables muscle par muscle (`src/domain/volumeTargets.ts`) ;
- « À améliorer » retient trois priorités au maximum. Les règles et leurs seuils sont dans `src/domain/improvements.ts`.
