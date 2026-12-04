# Le monde

Des premiers humains, il y a 400 000 ans. Une journée chez eux dure 12 minutes chez nous. Personne n'intervient.

## L'Histoire du jour
Un second bouton, un autre monde : une histoire de l'humanité qui se joue sur 24 heures (heure de Paris) et recommence à minuit. Tribus, guerres, villes, catastrophes, parfois l'espace, parfois une fin brutale. La date sert de graine : tout le monde voit la même journée, rien n'est enregistré. Adresse directe : ajouter `#histoire`.
- `histoire_moteur.js` les règles, `histoire.js` l'écran, `terre_grille.js` la Terre en 180 x 90 cases (produite par `atelier/scripts/grille.py`)
- changer une règle dans le moteur réécrit aussi la journée en cours et la veille

## Mise en ligne
1. Le site gratuit demande un dépôt public : Settings > General > Danger Zone > Change visibility (inutile avec GitHub Pro).
2. Settings > Pages > Source : « GitHub Actions ».
3. Onglet Actions > « Le monde » > Run workflow (ou attendre l'heure suivante).

Plusieurs fois par jour (GitHub vise toutes les 30 minutes mais saute parfois des passages), `tools/avancer.mjs` fait vivre le monde jusqu'au présent et garde son état dans `etat.json`.

## Où sont les choses
- à la racine : le site (`peuple.js` les habitants, `carte.js` la région, `gens.js` leur apparence, `monde.js` la caméra et l'interface)
- `atelier/` : tous les fichiers modifiables (Blender, FBX, GLB, textures, scripts) et l'ancienne démo des décors

Changer `GENESE` dans `monde.config.js` efface ce monde et en fait naître un autre.
GitHub peut mettre en pause les tâches planifiées d'un dépôt public après 60 jours sans activité : un bouton « Enable » dans l'onglet Actions les relance.
