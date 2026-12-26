# StoicFit

App de musculation et de nutrition, utilisée pour de vrai à la salle. Interface en français, tout est stocké sur le téléphone, sans compte ni serveur.

## Expo
- Le projet est en **Expo SDK 54**. Lire la doc de cette version avant d'écrire du code Expo : https://docs.expo.dev/versions/v54.0.0/
- Ajouter une librairie avec `npx expo install <paquet>`, pour obtenir une version compatible.
- Ne pas changer de version du SDK sans accord.
- `android/` est généré et ignoré par git : modifier `app.json` ou `modules/`, pas ce dossier.
- Les widgets et le minuteur de l'Horloge n'existent pas dans Expo Go. Garder leur import conditionnel, sinon l'app plante au démarrage. Ils se testent seulement sur un build Android.

## Données de l'utilisateur
- Ne jamais perdre l'historique des séances. Si le format des programmes ou des séries change : augmenter `CURRENT_SCHEMA_VERSION`, écrire la migration dans `src/store/workoutMigrations.ts` et la tester.
- Après une erreur de lecture, `programStore` bloque l'écriture pour ne pas écraser des données récupérables. Garder ce comportement.
- La vraie app `com.thalos.fitnesstracker` contient les vraies séances : ne jamais la désinstaller ni installer par-dessus sans sauvegarde et accord. Pour un essai, utiliser l'app séparée `com.thalos.fitnesstracker.demo`.

## Interface
- Charger le skill `stoicfit-design` avant de créer ou de modifier un écran, un composant ou un style.

## Catalogue d'exercices
- `exercises.json`, `bundledFrames.generated.ts` et `RAPPORT.md` sont générés par `scripts/catalog/build.mjs` : ne pas les modifier à la main.
- `src/media/bundledFrames.generated.ts` apparaît modifié en local, c'est voulu : ne pas le commiter ni l'annuler. Il pointe vers `assets/exercises/`, exclu de git car les droits des images ne sont pas établis (voir `CREDITS.md`).
- Les calculs (coach, volume, statistiques) vont dans `src/domain`, avec des tests, pas dans les écrans.

## Avant de dire que c'est fini
```bash
npm run typecheck
npm run lint
npm test
```
Puis dire ce qui reste à essayer sur le téléphone.
