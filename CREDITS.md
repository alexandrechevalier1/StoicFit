# Crédits et licences

## Données

| Source | Usage | Licence |
| --- | --- | --- |
| [free-exercise-db](https://github.com/yuhonas/free-exercise-db), commit `a304abf`, dérivé de [exercises.json](https://github.com/wrkout/exercises.json) | Liste, matériel, niveaux, muscles et consignes d'origine | The Unlicense (domaine public) pour les données JSON |

Les noms et consignes en français sont une adaptation condensée des textes d'origine. Les erreurs fréquentes sont rédigées pour StoicFit et n'ont pas été relues par un professionnel.

## Images d'exercices : non utilisables en l'état

Le README de free-exercise-db précise que ses images **ne doivent pas être supposées libres de droits**. Leur origine n'est pas établie ([ticket 13](https://github.com/yuhonas/free-exercise-db/issues/13)). Elles ne sont donc ni dans ce dépôt, ni destinées à une version distribuée de l'app.

`node scripts/catalog/build.mjs <clone> --with-images` les ajoute localement, pour un essai privé uniquement.

Les GIF « Gym visual » ne sont pas utilisés : ils demandent une licence.

## Librairies ajoutées

| Librairie | Usage | Licence |
| --- | --- | --- |
| react-native-body-highlighter 3.2.0 | Schéma du corps | MIT, © 2022 ELABBASSI Hicham |
| react-native-svg 15.12.1 | Affichage du schéma | MIT |
| jest, jest-expo, @types/jest | Tests (développement) | MIT |
| eslint, eslint-config-expo | Lint (développement) | MIT |
| sharp | Conversion des images (développement) | Apache-2.0 |
