# Voiflou The Game · Nacre

Quatre dragons, une clairière et deux boutons. Jeu de combat local pour 1 à 4 joueurs sur un seul écran, sans bots.

[**Télécharger le jeu**](https://github.com/Pinocchi00/Voiflou-The-Game/releases/download/v0.1.0/Nacre.html) · [Vidéo de gameplay](https://github.com/Pinocchi00/Voiflou-The-Game/releases/download/v0.1.0/Mouvement.mp4)

![Trois dragons dans la clairière](docs/Arene.png)

## Jouer

Ouvre `Nacre.html` dans Chrome ou Edge avec l’accélération graphique activée. Le jeu fonctionne hors ligne. Sélectionne **Arène locale**, puis chaque joueur rejoint la partie avec son bouton d’attaque. Choisis ton dragon avec gauche ou droite et lance la manche avec **Start** ou **Entrée**.

| Commande | Manette | Clavier AZERTY 1 | Clavier 2 |
| --- | --- | --- | --- |
| Se déplacer et viser | Stick gauche | ZQSD | Flèches |
| Rejoindre ou attaquer | A ou X | F | K |
| Esquiver | B ou RB | G | L |

Le premier coup brise le bouclier, le deuxième élimine le dragon. Le dernier en vie gagne. En solo, l’arène sert de terrain d’entraînement avec deux cibles inoffensives qui reviennent. Les manettes compatibles vibrent, et le salon permet de couper les vibrations.

## Les dragons

Nox tire une boule de plasma et possède le dash le plus long. Braise balaie la zone devant elle d’un souffle de feu à courte portée, que le stick oriente et qui brûle les tirs adverses. Silex projette trois cristaux qui rebondissent une fois. Volt charge un instant puis lâche un éclair presque immédiat : sa ligne de visée blanchit quand elle ne peut plus tourner, c’est le moment d’esquiver.

![Nox de profil et du dessus](docs/Nox-deux-vues.png)

## Développement

Projet JavaScript et Three.js testé avec Node.js 24 et npm. Depuis la racine du dépôt, exécute les commandes suivantes.

```sh
npm ci
npm run build
npm test
npm run check
```

`npm run equilibre` fait s’affronter des joueurs simulés et affiche le taux de victoire de chaque dragon à deux, trois et quatre joueurs.

Le build produit un fichier autonome dans `dist/Nacre.html`. La commande `npm run preview` reconstruit le jeu, lance les tests navigateur avec des manettes simulées et écrit les captures dans `dist/`. Elle utilise Chrome installé sur Windows par défaut. Sur un autre système, définis `CHROME_PATH` avec le chemin de l’exécutable.

| Dossier | Contenu |
| --- | --- |
| [src](src/) | Interface, simulation, modèles 3D, animations et effets |
| [scripts](scripts/) | Construction du fichier HTML autonome, banc d’équilibre |
| [tests](tests/) | Tests de simulation et scénarios dans Chrome |
| [docs](docs/) | Captures de référence |
