# WEALTH LAB

Laboratoire interactif de simulation patrimoniale : une tour de voxels 3D qui grandit avec votre épargne, un moteur de calcul mensuel transparent, un cône Monte Carlo, un comparateur de scénarios et un calcul inversé d’objectif. Tout est calculé dans le navigateur et aucune donnée ne quitte l’appareil.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script              | Rôle                                                     |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Serveur de développement Vite (HMR)                      |
| `npm run build`     | Vérification TypeScript stricte puis build de production |
| `npm run preview`   | Sert le build de production                              |
| `npm run typecheck` | Vérification des types seule                             |
| `npm test`          | Tests unitaires du moteur financier (Vitest)             |

Prérequis : Node 20+ et un navigateur compatible WebGL 2. Sans WebGL, une visualisation 2D de repli prend le relais.

---

## Organisation

L’application s’organise autour de cinq questions, accessibles en haut de l’écran (ou avec les touches <kbd>1</kbd> à <kbd>5</kbd>) :

| Vue        | Question                 | Contenu                                                     |
| ---------- | ------------------------ | ----------------------------------------------------------- |
| Projection | Combien j’aurai ?        | Scène 3D, cartes KPI, courbe boule de neige                 |
| Comparer   | Quel scénario choisir ?  | Scénarios A/B superposés ou côte à côte, écarts, jalons     |
| Objectif   | Combien épargner ?       | Calcul inversé, probabilité de réussite, application en un clic |
| Détail     | Année par année          | Tableau filtrable et export CSV                             |
| Apprendre  | Comprendre l’investissement | 21 leçons en 6 modules, glossaire de 35 termes, progression |

Les paramètres restent à gauche, regroupés en trois onglets : **Épargne** (capital, versements, horizon), **Allocation** et **Avancé** (inflation, fiscalité, frais, retrait).

**Thèmes** : clair par défaut, sombre en option (bouton lune/soleil, touche <kbd>T</kbd> ou palette ⌘K). Style épuré type néobanque : une seule police (Inter Tight, chiffres tabulaires), cartes sans bordure, accent bleu, intérêts en vert. La scène 3D suit le thème.

## Pour les débutants

- **Premiers pas** : un assistant s’ouvre à la première visite (et via le bouton « Premiers pas »). Il demande l’objectif, l’horizon, l’épargne de précaution, les montants et la réaction face à une baisse de 30 %. Il propose ensuite une allocation prudente, équilibrée ou dynamique, plafonnée selon l’horizon. Le récapitulatif affiche le résultat, la fourchette P10–P90, la probabilité d’atteindre l’objectif et l’effort mensuel nécessaire pour 70 % de chances. Le plan s’applique en un clic.
- **Explications « ? »** : chaque statistique (patrimoine, TRI, frais, fiscalité, plus-value, point de bascule, rente, cône, risque de perte, volatilité, probabilité…) a une bulle d’explication en langage simple, avec un repère et un lien vers la leçon correspondante.
- **Apprendre** : 6 modules :
  - les bases ;
  - les placements ;
  - les ETF ;
  - risque et rendement ;
  - les enveloppes fiscales (PEA, assurance-vie, CTO, PER) ;
  - la méthode (DCA, frais, rééquilibrage, règle des 4 %, erreurs de débutant).

  Les leçons proposent des chiffres clés, des encadrés et des boutons « Essayer » qui appliquent l’exemple au simulateur. La vue comprend aussi un glossaire avec recherche, et la progression est enregistrée. Ce contenu est pédagogique : il ne constitue pas un conseil en investissement, et les règles fiscales sont à vérifier sur service-public.fr.

## Fonctionnalités

### Scène 3D (React Three Fiber)

- **Tour de voxels instanciés** : jusqu’à 3 600 cubes arrondis, un cube valant un montant fixe (ajusté automatiquement).
  - Il y a une strate par classe d’actifs : livrets, obligations, actions.
  - Les versements sont mats, les intérêts composés luisent (canal émissif injecté dans le shader PBR) et les pertes apparaissent en cellules rouges réduites.
  - Chaque cube est animé individuellement : chute depuis le ciel, morphing et respiration proportionnelle à la volatilité.
- **Halo de probabilité** : un prisme translucide matérialise la fourchette P10–P90 du Monte Carlo, avec des étiquettes qui se désencombrent en espace écran.
- **Caméra inertielle** :
  - orbite amortie et zoom (boutons, ou ⌘/Ctrl + molette) ;
  - recentrage ;
  - décentrage optique (`setViewOffset`) qui compose la tour à droite du titre ;
  - **Vue éclatée** : strates séparées, vrillées et étiquetées ;
  - **Orbite** automatique.
- **Post-traitement** : bloom mipmap, vignette, tone mapping ACES, sol « laboratoire » en shader et poussière en suspension.
- **Performances** : la scène est chargée à la demande (lazy) et le rendu se met en pause hors écran.

### Time-lapse

Le bouton Lecture (ou la touche <kbd>Espace</kbd>) déroule les années 0 → N, à une vitesse de ½× à 4×, avec une barre de lecture que l’on peut faire glisser. La tour, les courbes (tête de lecture), les cartes KPI et les compteurs sont synchronisés image par image. Pendant la lecture, les odomètres passent en mode mécanique : chaque roue repose sur un chiffre net et ne tourne que pendant la retenue.

### Moteur financier

- Capital initial de 0 à 250 k€, avec les boutons −1 000 / +500 / +1 000 / +10 k€.
- Versement mensuel de 0 à 5 000 €, avec une revalorisation annuelle en %.
- Horizon de 1 à 40 ans, avec des repères aimantés à 5 / 10 / 15 / 20 / 30.
- **Allocation** : Actions/ETF (8 %, forte volatilité), Livrets (3 %, sans volatilité) et Obligations (4,5 %, faible volatilité).
  - La somme reste toujours à 100 % : rééquilibrage proportionnel, verrous par ligne et barre segmentée à deux poignées.
  - Rendement et volatilité sont modifiables par classe.
- **Paramètres avancés** :
  - inflation, en euros courants ou constants ;
  - fiscalité : PEA (17,2 % de prélèvements sociaux, 30 % avant 5 ans), CTO (flat tax 30 %) ou brut ;
  - frais annuels (0,20 % vs 1,80 %…) ;
  - capitalisation mensuelle ou annuelle ;
  - taux de retrait de la rente.

### Visualisation et analyse

- **Projection** : courbe « boule de neige » multicouche avec ces couches :
  - capital investi ;
  - intérêts composés ;
  - fiscalité latente ;
  - ligne « sans frais » ;
  - scénario A ;
  - cône Monte Carlo P10/P25/P75/P90 et médiane.

  Elle comporte aussi des marqueurs (point de bascule, seuil PEA 5 ans) et un réticule aimanté dont l’infobulle donne : capital total, effort d’épargne, gains, frais, rente mensuelle et fourchette P10–P90.
- **Comparateur A/B** : figer le scénario courant en A, puis le modifier pour obtenir B ou appliquer une variante en un clic. L’affichage peut être superposé (aire d’écart) ou côte à côte, avec l’écart en € et en %, une table de jalons et l’inversion A ↔ B.
- **Tableau** : détail année par année ou tous les 5 ans, avec barres de progression versé/intérêts, ligne de bascule mise en évidence et export CSV.
- **Objectif (calcul inversé)** : pour atteindre un patrimoine cible, l’outil calcule :
  - le versement mensuel requis ;
  - l’effort prudent, c’est-à-dire celui qui réussit dans 80 % des scénarios Monte Carlo ;
  - l’horizon nécessaire au rythme actuel ;
  - le capital de départ équivalent.

  Il affiche aussi la probabilité de réussite actuelle et permet d’appliquer le résultat d’un clic.

### Cartes KPI (avec sparklines)

| Carte                     | Contenu                                                                    |
| ------------------------- | -------------------------------------------------------------------------- |
| Patrimoine final estimé   | Odomètre, rendement net annualisé (TRI), valeur en euros d’aujourd’hui     |
| Plus-value générée        | Gains, multiplicateur ×, rythme des intérêts par jour et par mois          |
| Point de bascule          | Année où les intérêts annuels dépassent les versements                     |
| Rente mensuelle           | Retrait soutenable au taux choisi (4 % par défaut), réglable               |
| Cône de probabilités      | P10 / médiane / P90, risque de perte, volatilité du portefeuille           |

### Palette de commandes <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd>

La palette propose une recherche floue, groupée et navigable au clavier, avec :

- **Scénarios prêts à l’emploi** : Débutant 150 €/mois, Stratégie ETF Long Terme, Comparatif Livret vs Bourse, Impact des frais, Démarrer 5 ans plus tôt, Indépendance financière, Profil prudent et Objectif 500 000 €.
- **Actions** : réinitialiser, exporter, importer, figer A.
- **Affichage** : vue éclatée, orbite, time-lapse.
- **Navigation** et **profils**.

### Persistance

Les paramètres, le scénario A, les profils nommés (24 maximum) et les préférences d’affichage sont enregistrés automatiquement dans `localStorage` :

- l’écriture est différée, avec un vidage à la fermeture de l’onglet ;
- un indicateur montre l’état de la sauvegarde ;
- l’export et l’import se font en JSON, avec une validation et un assainissement stricts des données importées.

---

## Raccourcis clavier

| Touche                     | Action                                               |
| -------------------------- | ---------------------------------------------------- |
| <kbd>⌘/Ctrl</kbd> <kbd>K</kbd> | Palette de commandes                             |
| <kbd>Espace</kbd>          | Lancer / mettre en pause le time-lapse               |
| <kbd>E</kbd>               | Vue éclatée                                          |
| <kbd>O</kbd>               | Orbite automatique                                   |
| <kbd>1</kbd>–<kbd>5</kbd>  | Vues Projection / Comparer / Objectif / Détail / Apprendre |
| <kbd>T</kbd>               | Thème clair / sombre                                 |
| <kbd>←</kbd> <kbd>→</kbd>  | Curseurs, graphiques (année par année), barre de lecture |
| <kbd>⌘/Ctrl</kbd> + molette | Zoom de la scène 3D                                 |

---

## Méthodologie de calcul

Le moteur (`src/lib/finance/engine.ts`) simule **mois par mois** et pour chaque classe d’actifs séparément.

1. **Versements** en début de mois, répartis selon l’allocation. Le versement de l’année *k* vaut `M × (1 + g)^k`, où *g* est la revalorisation annuelle.
2. **Rendement** :
   - en capitalisation mensuelle, `r / 12` par mois ;
   - en capitalisation annuelle, les intérêts simples au prorata sont crédités à chaque anniversaire.
3. **Frais** : prélevés chaque mois (`frais / 12`) sur les actions et obligations. Les livrets réglementés en sont exempts.
4. **Fiscalité latente** : appliquée sur les plus-values des actions et obligations, au taux du régime (PEA : 30 % avant 5 ans puis 17,2 % ; CTO : 30 %). Les livrets sont nets d’impôt.
5. **Euros constants** : chaque flux est déflaté à sa propre date, `(1 + inflation)^(-t)`.
6. **Point de bascule** : première année où les intérêts nets de l’année dépassent les versements de l’année.
7. **Rendement annualisé** : TRI des flux nets, par dichotomie sur un taux mensuel, puis annualisé. En euros constants, il est converti en rendement réel.
8. **Monte Carlo** : 500 trajectoires déterministes (graine fixe, générateur mulberry32 et Box–Muller).
   - Les rendements mensuels sont log-normaux, avec une espérance égale au rendement déterministe.
   - Actions et obligations sont corrélées (ρ = 0,15) ; les livrets suivent la trajectoire certaine.
   - Les percentiles P10/P25/P50/P75/P90 sont calculés pour chaque année.
9. **Calcul inversé** : dichotomie sur le moteur complet, donc les frais, la fiscalité, l’inflation et la capitalisation sont pris en compte. La version « prudente » cible 80 % de réussite sur les tirages Monte Carlo.

Les 16 tests de `src/lib/finance/__tests__/engine.test.ts` vérifient :

- les formules fermées : capital seul, annuités, prorata annuel ;
- la fiscalité PEA/CTO ;
- les frais ;
- les euros constants ;
- la cohérence du tableau annuel ;
- le point de bascule ;
- les propriétés du Monte Carlo : dégénérescence sans volatilité, ordre des percentiles, moyenne ;
- les solveurs ;
- le TRI.

> Projections indicatives fondées sur des hypothèses de rendement constantes : elles ne constituent ni une garantie ni un conseil en investissement.

---

## Architecture

```
src/
├── lib/
│   ├── finance/        moteur pur et testé : types, défauts, simulation, Monte Carlo, solveurs, presets
│   ├── format.ts       formats fr-FR (€, %, compacts k€/M€)
│   ├── math.ts         interpolation, amortissement, ticks « ronds », courbes monotones (Fritsch–Carlson)
│   └── io.ts           export / import JSON
├── state/
│   ├── store.ts        store Zustand persistant (paramètres, scénario A, profils, UI)
│   ├── sanitize.ts     validation des données externes, normalisation de l’allocation
│   ├── simulation.tsx  contexte de calcul dérivé (résultats, Monte Carlo, scénario A), valeurs différées
│   ├── playback.ts     état du time-lapse
│   └── sceneBus.ts     commandes caméra
├── hooks/              moteur du time-lapse, raccourcis, visibilité / taille d’éléments
└── components/
    ├── scene/          tour de voxels, sol, halo de probabilité, caméra, post-traitement
    ├── hero/           scène principale, titre, légendes, barre de lecture
    ├── kpi/            cartes KPI
    ├── analysis/       projection, comparateur, tableau, objectif
    ├── charts/         graphique SVG sur mesure (couches, réticule, morphing), sparklines
    ├── controls/       panneau de paramètres, allocation, paramètres avancés
    ├── command/        palette ⌘K
    ├── layout/         barre supérieure, fond, méthodologie, dock de résultat (mobile)
    └── ui/             odomètre, curseur de précision aimanté, champs, contrôles segmentés, cartes réactives
```

**Stack** : Vite 7, React 19, TypeScript strict, Tailwind CSS v4 (tokens `@theme`, container queries), Three.js / React Three Fiber / drei / postprocessing, Framer Motion, Zustand, Lucide React et Vitest.

**Détails d’interaction** :

- curseurs avec graduations en loupe gaussienne, aimantation (avec vibration sur mobile) et saisie clavier ;
- odomètres à ressort par chiffre ;
- courbes qui morphosent point par point ;
- cartes réactives au curseur (halo, bordure lumineuse, inclinaison) ;
- transitions d’onglets en `layoutId` ;
- respect de `prefers-reduced-motion` ;
- mise en page responsive : grille Bento sur desktop, scène 3D en tête et dock de résultat flottant sur mobile.
