# Le monde

Des premiers humains, il y a 250 000 ans, sur les plateaux calcaires des Causses. Un seul monde, qui avance en direct même quand personne ne regarde. Une journée chez eux dure 12 minutes chez nous. Personne n'intervient.

## L'Histoire du jour
Un second bouton, un autre monde : une histoire de l'humanité qui se joue sur 24 heures (heure de Paris) et recommence à minuit. Tribus, guerres, villes, catastrophes, parfois l'espace, parfois une fin brutale. La date sert de graine : tout le monde voit la même journée, rien n'est enregistré. Adresse directe : ajouter `#histoire`.
- `histoire_moteur.js` les règles, `histoire.js` l'écran, `terre_grille.js` la Terre en 180 x 90 cases (produite par `atelier/scripts/grille.py`)
- changer une règle dans le moteur réécrit aussi la journée en cours et la veille

## Mise en ligne
1. Le site gratuit demande un dépôt public : Settings > General > Danger Zone > Change visibility (inutile avec GitHub Pro).
2. Settings > Pages > Source : « GitHub Actions ».
3. Onglet Actions > « Le monde » > Run workflow (ou attendre l'heure suivante).

Plusieurs fois par jour (GitHub vise toutes les 30 minutes mais saute parfois des passages), `tools/avancer.mjs` fait vivre chaque monde jusqu'au présent et garde son état dans `etat_causses.json`.

## Où sont les choses
- à la racine : le site (`peuple.js` les habitants, `carte.js` la région, `gens.js` leur apparence, `monde.js` la caméra et l'interface)
- `atelier/` : tous les fichiers modifiables (Blender, FBX, GLB, textures, scripts) et l'ancienne démo des décors

Les mondes sont décrits dans `mondes.js`. Changer la `genese` d'un monde efface son histoire et le fait renaître.

## L'Ardèche
- `ardeche.js` le plateau, les gorges, la rivière, les avens et les grottes (galeries, salles) ; `grottes.js` les dessine et ouvre la colline en coupe quand on s'approche
- `dur.js` ce qui rend la vie fragile : maladies, naissances difficiles, fauves, crues, ours dans les grottes ; et la mémoire du groupe (lieux dangereux, bonnes grottes, feu qui enfume, lances durcies)
- `faune.js` les bêtes, dessinées à partir de `f_*.wasm` (des GLB renommés, sources Blender, GLB et FBX dans `atelier/faune/`, script `atelier/scripts/animaux/betes.py`)
- `sons.js` les sons, fabriqués à la volée
GitHub peut mettre en pause les tâches planifiées d'un dépôt public après 60 jours sans activité : un bouton « Enable » dans l'onglet Actions les relance.

> Seul Les Causses est gardé ; Normandie et Ardèche sont dans l'historique git.
## Mise à jour : tribus, grande bande, vitesses
- Troisième monde, **Les Causses** : une bande de 46 personnes qui commence unie. Les tensions montent avec le nombre et la faim, puis une partie part fonder son groupe (parfois en rupture, ce qui crée une tribu rivale).
- Entre groupes proches : troc (peaux, lances), fêtes communes, affrontements de territoire quand la faim et la rancune montent.
- Vitesses : en direct, ×2, ×5, ×10, ×50, ×100. Au-delà du direct on regarde en avance, le monde réel n'est pas modifié.

## Les visages (décembre 2026)
- Les têtes sont sculptées dans `atelier/scripts/personnages/tete.py` : crâne long et bas, chignon occipital, double arcade, nez large, mandibule sans menton. Relancer la chaîne : `modele*.py`, `export*.py`, `rig.py`, puis `suite.sh homme|femme|enfant`.
- `loupe.py` donne au visage plus de triangles et de pixels qu'au reste du corps ; `oeil.py` fait des yeux nets.
- Deux formes clés sont dosées en direct par `gens.js` : `Paupieres` (cligner, dormir) et `Parole` (parler, mâcher).
- Les peintures de tribu (`individus.js`, `PIGMENTS`) : ocre rouge, ocre jaune, noir de manganèse, craie. L'ocre est attestée en Europe à cette époque, son usage sur la peau reste une hypothèse.

## Le décor (Noël 2026)
- `prairie.js` l'herbe (un seul dessin qui suit le regard) et la silhouette des arbres lointains, à la couleur de la saison
- `fondre.js` regroupe les pièces immobiles (huttes, grottes, cadres) pour alléger l'affichage
- `*_loin.wasm` les personnages légers, affichés au-delà de 24 m (15 m sur téléphone), produits par `atelier/scripts/personnages/loin.py`
