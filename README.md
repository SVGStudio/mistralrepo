# ÉcoTrajet

**Comparateur de trajets du quotidien : coût complet, temps, CO2 et calories.**

ÉcoTrajet est un site web gratuit et sans inscription qui compare, sur un même trajet domicile-travail (ou étudiant, ou personnel), quatre façons de se déplacer : **voiture, transports en commun, vélo (mécanique ou électrique) et marche**. Pour chaque mode, il calcule :

- le **coût complet annuel** (carburant ou électricité, entretien, assurance, usure et décote pour la voiture ; abonnement pour les transports ; achat amorti pour le vélo) ;
- le **temps de trajet annuel**, à partir de vitesses moyennes porte-à-porte réalistes selon le contexte (grande ville ou périurbain) ;
- les **émissions de CO2 annuelles**, par personne, construction du véhicule incluse ;
- les **calories dépensées** pour les modes actifs.

Le tout avec un recalcul en direct, des scénarios télétravail, un partage de résultats par lien et des hypothèses de calcul **totalement transparentes** sur la page Méthode.

## Fonctionnalités

- Simulateur complet avec 9 paramètres (distance, aller-retour, fréquence hebdomadaire, semaines par an, télétravail, type de motorisation, abonnement, frais de péage ou parking, contexte urbain ou périurbain)
- Comparaison de 5 modes de déplacement sur 4 indicateurs annuels
- Verdicts automatiques : le moins cher, le plus rapide, le plus sobre, le plus actif
- Graphiques en barres clairs pour chaque indicateur
- Recalcul en direct à chaque modification des paramètres
- Partage de résultats par lien (paramètres encodés dans l'URL, aucune donnée stockée côté serveur)
- Sauvegarde automatique des paramètres dans le navigateur (localStorage)
- Validation des entrées avec messages d'erreur explicites
- Page Méthode détaillée : coûts kilométriques, facteurs d'émission, vitesses, calories, limites et sources
- Design responsive (mobile, tablette, ordinateur), accessible (navigation clavier, ARIA, contrastes)
- SEO : balises meta, Open Graph, données structurées JSON-LD (WebApplication et FAQPage), sitemap, robots.txt, page 404

## Technologies

- **HTML5** sémantique (2 pages + page 404)
- **CSS3** moderne : variables personnalisées, grille, media queries, prefers-reduced-motion
- **JavaScript vanilla** (aucune dépendance, aucun framework, aucun appel réseau)
- Données 100 % locales : aucun compte, aucun cookie tiers, aucun serveur

Le site est un ensemble de fichiers statiques : il se déploie sur n'importe quel hébergement statique (GitHub Pages, Netlify, Cloudflare Pages…), gratuitement.

## Structure du projet

```
.
├── index.html          Page principale : simulateur et FAQ
├── methode.html        Hypothèses de calcul détaillées et sources
├── 404.html            Page d'erreur
├── css/
│   └── styles.css      Styles globaux
├── js/
│   └── app.js          Moteur de calcul, interface, persistance
├── assets/
│   └── favicon.svg     Icône du site
├── robots.txt          Directives pour les robots d'indexation
├── sitemap.xml         Plan du site
├── LICENSE             Licence MIT
└── README.md
```

## Installation et lancement

Aucune installation n'est nécessaire : le site est statique.

**Option 1 : ouvrir directement**

Ouvrez `index.html` dans un navigateur. Tout fonctionne immédiatement.

**Option 2 : serveur local (recommandé)**

```bash
# Avec Python 3
python3 -m http.server 8080

# Avec Node.js
npx serve .
```

Puis ouvrez http://localhost:8080.

## Déploiement

**GitHub Pages** : dans les paramètres du dépôt, activez Pages avec la branche `main` et le dossier racine (`/`). Le site est alors servi à l'adresse indiquée. Si vous utilisez un domaine différent de `svgstudio.github.io/mistralrepo`, mettez à jour les URL canoniques dans `index.html` et `methode.html`, ainsi que `robots.txt` et `sitemap.xml`.

## Méthode de calcul (résumé)

Les valeurs par défaut sont des ordres de grandeur documentés sur la page Méthode :

| Mode | Coût | CO2 (g/km/pers.) | Vitesse urbaine (km/h) |
| --- | --- | --- | --- |
| Voiture essence | 0,235 €/km complet | 210 | 22 |
| Voiture électrique | 0,105 €/km complet | 55 | 22 |
| Transports en commun | abonnement mensuel × 12 | 35 | 18 |
| Vélo | 150 €/an | 0 | 15 |
| Vélo électrique | 330 €/an | 5 | 18 |
| Marche | 0 €/an | 0 | 4,8 |

Formules : trajets annuels = (jours/semaine − jours sans trajet) × semaines × (2 si aller-retour), puis coûts, temps, CO2 et calories par mode. À la vitesse de chaque mode s'ajoute un temps d'accès fixe (voiture 6 min, transports 8 min, vélo 2 min). Toutes les hypothèses, leur justification et les limites sont détaillées dans `methode.html`.

## Limites connues

- La distance est saisie manuellement : la version actuelle ne calcule pas d'itinéraire réel.
- Le coût de la voiture suppose une conduite seule (covoiturage : divisez le coût et le CO2 par le nombre d'occupants).
- Les facteurs d'émission des transports en commun varient selon les réseaux.
- Les prix de l'énergie évoluent : ajustez les hypothèses si besoin.

## Améliorations envisageables

- Intégration d'itinéraires réels via des données ouvertes (OpenStreetMap)
- Covoiturage : paramètre du nombre d'occupants pour la voiture
- Widget de comparaison intégrable pour les sites d'entreprises et de collectivités
- Version PWA installable, utilisable hors ligne
- Anglais et autres langues

## Licence

Projet sous licence MIT (voir `LICENSE`).
