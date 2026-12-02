import type { ParamsPatch } from '../lib/finance/presets';

export type LessonBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'callout'; tone: 'tip' | 'warn' | 'info'; title?: string; text: string }
  | { kind: 'figures'; items: { value: string; label: string }[] }
  | { kind: 'compare'; rows: { label: string; a: string; b: string }[]; a: string; b: string };

export interface LessonTry {
  label: string;
  params: ParamsPatch;
  tab?: 'projection' | 'compare' | 'goal' | 'table';
  goal?: number;
  /** When set, the current parameters patched with `a` are frozen as scenario A first. */
  compareA?: { label: string; params: ParamsPatch; labelB: string };
}

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  blocks: LessonBlock[];
  takeaway: string;
  try?: LessonTry;
}

export interface LearnModule {
  id: string;
  title: string;
  subtitle: string;
  level: 'Débutant' | 'Intermédiaire';
  lessons: Lesson[];
}

export const MODULES: LearnModule[] = [
  {
    id: 'basics',
    title: 'Les bases',
    subtitle: 'Pourquoi investir, et ce qui fait grossir l’argent',
    level: 'Débutant',
    lessons: [
      {
        id: 'why-invest',
        title: 'Pourquoi investir plutôt qu’épargner ?',
        minutes: 3,
        summary: 'Épargner met de l’argent de côté ; investir le fait travailler.',
        blocks: [
          { kind: 'p', text: 'Épargner, c’est ne pas dépenser une partie de ses revenus. Investir, c’est confier cette épargne à quelque chose qui rapporte : des entreprises (actions), des États ou des entreprises qui empruntent (obligations), ou une banque (livrets).' },
          { kind: 'p', text: 'Sur un compte courant, l’argent ne rapporte rien et perd chaque année un peu de valeur à cause de l’inflation. Sur le long terme, investir est le moyen le plus accessible de faire croître un patrimoine.' },
          { kind: 'list', items: ['Préparer un projet dans 5, 10 ou 20 ans (achat immobilier, études des enfants…).', 'Compléter sa retraite.', 'Gagner en liberté : avoir le choix de travailler moins, ou autrement.'] },
          { kind: 'callout', tone: 'warn', title: 'Pas de rendement sans risque', text: 'Tout placement qui promet un gain élevé et garanti est suspect. Plus on vise haut, plus la valeur peut baisser en cours de route.' },
        ],
        takeaway: 'Investir sert à protéger son argent de l’inflation et à le faire croître sur la durée — en acceptant un risque proportionné.',
      },
      {
        id: 'emergency',
        title: 'D’abord : l’épargne de précaution',
        minutes: 2,
        summary: 'Avant d’investir, mettez de côté de quoi encaisser un imprévu.',
        blocks: [
          { kind: 'p', text: 'L’épargne de précaution, c’est un matelas disponible immédiatement, sans risque, pour faire face à une panne de voiture, une perte d’emploi ou une facture imprévue.' },
          { kind: 'figures', items: [{ value: '3 à 6 mois', label: 'de dépenses courantes, repère usuel' }, { value: '0 risque', label: 'livrets réglementés (Livret A, LDDS)' }, { value: '24 h', label: 'pour récupérer l’argent' }] },
          { kind: 'p', text: 'Pourquoi c’est important pour investir : sans ce matelas, un imprévu peut vous forcer à vendre vos placements au pire moment, par exemple en pleine baisse de la Bourse.' },
          { kind: 'callout', tone: 'tip', text: 'Le Livret A et le LDDS sont garantis par l’État, sans impôt, et disponibles à tout moment. Leur taux est fixé par les pouvoirs publics et révisé régulièrement.' },
        ],
        takeaway: 'Constituez 3 à 6 mois de dépenses sur un livret avant d’investir en Bourse.',
      },
      {
        id: 'inflation',
        title: 'L’inflation, l’ennemi silencieux',
        minutes: 3,
        summary: 'Pourquoi 1 000 € aujourd’hui ne vaudront pas 1 000 € demain.',
        blocks: [
          { kind: 'p', text: 'L’inflation est la hausse générale des prix. Quand elle est de 2 % par an, un panier de courses à 100 € coûte 102 € l’année suivante. Votre billet de 100 € achète donc un peu moins.' },
          { kind: 'figures', items: [{ value: '≈ 2 %', label: 'objectif d’inflation de la BCE' }, { value: '−18 %', label: 'pouvoir d’achat perdu en 10 ans à 2 %/an' }, { value: '≈ 35 ans', label: 'pour que les prix doublent à 2 %/an' }] },
          { kind: 'p', text: 'Un placement n’enrichit réellement que s’il rapporte plus que l’inflation. On parle de rendement « réel » : rendement affiché moins inflation.' },
          { kind: 'callout', tone: 'info', text: 'Dans le simulateur, le réglage « Euros constants » (onglet Avancé) affiche tous les montants en pouvoir d’achat d’aujourd’hui.' },
        ],
        takeaway: 'Ce qui compte, c’est le rendement après inflation : laisser dormir son argent, c’est perdre du pouvoir d’achat.',
        try: { label: 'Afficher en euros d’aujourd’hui', params: { valueMode: 'real' } },
      },
      {
        id: 'compound',
        title: 'Les intérêts composés',
        minutes: 4,
        summary: 'Les gains produisent eux-mêmes des gains : l’effet boule de neige.',
        blocks: [
          { kind: 'p', text: 'Si vous placez 1 000 € à 7 %, vous gagnez 70 € la première année. Si vous laissez ces 70 € investis, la deuxième année vous gagnez 7 % de 1 070 €, soit 74,90 €. Les gains s’ajoutent au capital et rapportent à leur tour.' },
          { kind: 'figures', items: [{ value: '1 967 €', label: '1 000 € à 7 % pendant 10 ans' }, { value: '3 870 €', label: '… pendant 20 ans' }, { value: '7 612 €', label: '… pendant 30 ans' }] },
          { kind: 'p', text: 'La courbe n’est pas une ligne droite : elle s’accélère. La plus grande partie des gains arrive dans les dernières années. C’est pourquoi commencer tôt compte souvent plus que le montant investi.' },
          { kind: 'callout', tone: 'tip', title: 'La règle de 72', text: 'Divisez 72 par le rendement annuel pour estimer le temps de doublement : à 6 %, un capital double en environ 12 ans ; à 2 %, en 36 ans.' },
        ],
        takeaway: 'Le temps est l’ingrédient principal : laisser ses gains investis le plus longtemps possible.',
        try: { label: 'Voir 100 €/mois pendant 35 ans', params: { initialCapital: 0, monthlyContribution: 100, contributionGrowth: 0, years: 35 } },
      },
    ],
  },
  {
    id: 'products',
    title: 'Les placements',
    subtitle: 'Livrets, actions, obligations, fonds euros : qui fait quoi',
    level: 'Débutant',
    lessons: [
      {
        id: 'savings-accounts',
        title: 'Livrets et fonds euros : la sécurité',
        minutes: 3,
        summary: 'Capital garanti, disponible, mais rendement modeste.',
        blocks: [
          { kind: 'p', text: 'Les livrets réglementés (Livret A, LDDS, LEP) sont garantis par l’État, sans impôt et sans frais. Leur rendement suit à peu près l’inflation : ils protègent, mais enrichissent peu.' },
          { kind: 'list', items: ['Livret A : plafond de 22 950 €.', 'LDDS : plafond de 12 000 €.', 'LEP : mieux rémunéré, réservé aux revenus modestes.'] },
          { kind: 'p', text: 'Le fonds euros d’une assurance-vie garantit aussi le capital (hors frais), avec un rendement souvent un peu supérieur aux livrets, mais l’argent est un peu moins vite disponible.' },
          { kind: 'callout', tone: 'info', text: 'Dans le simulateur, la catégorie « Livrets » représente ces placements sans risque.' },
        ],
        takeaway: 'Idéal pour l’épargne de précaution et les projets à moins de 3–5 ans, pas pour faire croître un patrimoine sur 20 ans.',
      },
      {
        id: 'stocks',
        title: 'Les actions',
        minutes: 4,
        summary: 'Devenir copropriétaire d’entreprises.',
        blocks: [
          { kind: 'p', text: 'Une action est une petite part d’une entreprise. Si l’entreprise grandit et fait des bénéfices, la valeur de l’action monte et elle peut verser une partie des bénéfices (le dividende).' },
          { kind: 'p', text: 'Sur longue période, les actions sont le placement qui a le plus rapporté, car elles profitent de la croissance de l’économie mondiale. Mais leur prix varie beaucoup : −20 % à −50 % lors des crises, parfois en quelques semaines.' },
          { kind: 'callout', tone: 'warn', title: 'Choisir des actions une à une', text: 'Parier sur quelques entreprises est risqué : une seule faillite peut faire très mal. La plupart des particuliers ont intérêt à acheter tout le marché d’un coup, via un ETF.' },
        ],
        takeaway: 'Les actions sont le moteur de croissance d’un portefeuille, à condition de les garder longtemps et de diversifier.',
      },
      {
        id: 'bonds',
        title: 'Les obligations',
        minutes: 3,
        summary: 'Prêter de l’argent à un État ou une entreprise.',
        blocks: [
          { kind: 'p', text: 'Une obligation est un prêt : vous prêtez à un État ou une entreprise, qui vous verse des intérêts réguliers (le coupon) puis rembourse à une date prévue.' },
          { kind: 'p', text: 'Elles varient moins que les actions et rapportent moins en moyenne. Leur prix baisse quand les taux d’intérêt montent (comme en 2022), et monte quand les taux baissent.' },
          { kind: 'callout', tone: 'tip', text: 'Dans un portefeuille, les obligations servent d’amortisseur : elles réduisent les secousses, au prix d’un rendement moyen plus faible.' },
        ],
        takeaway: 'Les obligations stabilisent le portefeuille ; on en ajoute davantage quand l’échéance approche.',
      },
    ],
  },
  {
    id: 'etf',
    title: 'Les ETF',
    subtitle: 'Le moyen le plus simple d’investir en Bourse',
    level: 'Débutant',
    lessons: [
      {
        id: 'etf-basics',
        title: 'Qu’est-ce qu’un ETF ?',
        minutes: 4,
        summary: 'Un panier de centaines d’entreprises, acheté en une seule fois.',
        blocks: [
          { kind: 'p', text: 'Un ETF (ou « tracker », ou fonds indiciel coté) est un fonds qui reproduit un indice boursier. Acheter une part d’ETF MSCI World, c’est détenir d’un coup un petit morceau d’environ 1 400 grandes entreprises de 23 pays développés.' },
          { kind: 'list', items: ['Diversifié : une faillite pèse très peu.', 'Peu cher : souvent 0,1 à 0,4 % de frais par an, contre 1,5 à 2,5 % pour un fonds classique.', 'Simple : pas besoin de choisir des entreprises ni de suivre l’actualité.', 'Liquide : il s’achète et se vend en Bourse comme une action.'] },
          { kind: 'p', text: 'Un ETF ne cherche pas à battre le marché : il fait comme le marché. Or, sur 15 ans, la grande majorité des fonds gérés activement font moins bien que leur indice, notamment à cause de leurs frais.' },
        ],
        takeaway: 'Un ETF large et peu cher est la brique de base recommandée pour débuter en Bourse.',
        try: { label: 'Simuler 90 % ETF sur 25 ans', params: { allocation: { equities: { weight: 90 }, bonds: { weight: 0 }, savings: { weight: 10 } }, feeRate: 0.2, years: 25 } },
      },
      {
        id: 'indices',
        title: 'Les grands indices',
        minutes: 3,
        summary: 'MSCI World, S&P 500, CAC 40… que contiennent-ils ?',
        blocks: [
          { kind: 'list', items: ['MSCI World : environ 1 400 entreprises des pays développés, environ 70 % américaines.', 'MSCI ACWI / All-World : le World plus les pays émergents (Chine, Inde, Brésil…).', 'S&P 500 : les 500 plus grandes entreprises américaines.', 'Stoxx Europe 600 : 600 entreprises européennes.', 'CAC 40 : 40 grandes entreprises françaises — peu diversifié à lui seul.'] },
          { kind: 'callout', tone: 'tip', text: 'Pour débuter, un seul ETF « Monde » (MSCI World ou ACWI) suffit souvent : il couvre déjà des milliers d’entreprises dans des dizaines de pays.' },
        ],
        takeaway: 'Plus l’indice est large, plus le risque lié à un pays ou un secteur est dilué.',
      },
      {
        id: 'etf-choose',
        title: 'Bien choisir son ETF',
        minutes: 4,
        summary: 'Frais, capitalisation, éligibilité PEA, taille du fonds.',
        blocks: [
          { kind: 'list', items: ['Les frais (TER) : ce que le fonds prélève chaque année. Viser moins de 0,4 %.', 'Capitalisant ou distribuant : un ETF capitalisant réinvestit automatiquement les dividendes (pratique pour les intérêts composés et fiscalement plus simple) ; un distribuant les verse sur votre compte.', 'Éligible PEA : certains ETF Monde sont accessibles dans un PEA grâce à une construction particulière (réplication synthétique). C’est indiqué dans leur fiche.', 'Taille et ancienneté : un fonds de plusieurs centaines de millions d’euros risque peu de fermer.', 'L’émetteur : Amundi, iShares, BNP Paribas, Xtrackers, Vanguard… les grands noms se valent.'] },
          { kind: 'callout', tone: 'info', text: 'Ce simulateur ne recommande aucun produit précis. Comparez les documents d’information clés (DIC) avant d’acheter.' },
        ],
        takeaway: 'Un ETF Monde, capitalisant, peu cher et éligible à votre enveloppe : c’est l’essentiel.',
      },
    ],
  },
  {
    id: 'risk',
    title: 'Risque et rendement',
    subtitle: 'Comprendre les baisses pour ne pas les subir',
    level: 'Débutant',
    lessons: [
      {
        id: 'risk-return',
        title: 'Le couple risque / rendement',
        minutes: 3,
        summary: 'Pourquoi on ne peut pas avoir l’un sans l’autre.',
        blocks: [
          { kind: 'p', text: 'Plus un placement peut rapporter, plus sa valeur fluctue. La volatilité mesure ces fluctuations : c’est l’écart typique entre le rendement d’une année et la moyenne.' },
          { kind: 'compare', a: 'Rendement moyen*', b: 'Volatilité*', rows: [{ label: 'Livrets', a: '≈ inflation', b: '0 %' }, { label: 'Obligations', a: '2 à 4 %', b: '5 à 8 %' }, { label: 'Actions monde', a: '6 à 8 %', b: '15 à 20 %' }] },
          { kind: 'callout', tone: 'info', text: '* Ordres de grandeur historiques sur longue période, nominaux. Les performances passées ne préjugent pas des performances futures.' },
        ],
        takeaway: 'On choisit son niveau de risque selon sa durée de placement et sa capacité à supporter les baisses.',
        try: { label: 'Comparer prudent vs dynamique', params: { allocation: { equities: { weight: 80 }, bonds: { weight: 10 }, savings: { weight: 10 } } }, tab: 'compare', compareA: { label: 'Prudent 20 % actions', params: { allocation: { equities: { weight: 20 }, bonds: { weight: 50 }, savings: { weight: 30 } } }, labelB: 'Dynamique 80 % actions' } },
      },
      {
        id: 'crashes',
        title: 'Les krachs de l’histoire',
        minutes: 4,
        summary: 'Ils arrivent, et les marchés ont fini par s’en remettre.',
        blocks: [
          { kind: 'figures', items: [{ value: '−49 %', label: 'S&P 500, bulle Internet (2000–2002)' }, { value: '−57 %', label: 'S&P 500, crise financière (2007–2009)' }, { value: '−34 %', label: 'S&P 500, Covid, en un mois (2020)' }] },
          { kind: 'p', text: 'Chaque fois, ceux qui ont vendu dans la panique ont transformé une baisse temporaire en perte définitive. Ceux qui ont gardé — et continué à investir — ont retrouvé puis dépassé leur niveau d’avant, en quelques mois (2020) ou quelques années (2000, 2008).' },
          { kind: 'callout', tone: 'warn', text: 'Une reprise n’est jamais garantie ni rapide : le Nikkei japonais a mis plus de 30 ans à retrouver son record de 1989. D’où l’importance de diversifier entre pays.' },
        ],
        takeaway: 'Une baisse de 30 % arrivera probablement pendant votre vie d’investisseur. Prévoyez-la plutôt que de la subir.',
      },
      {
        id: 'horizon',
        title: 'L’horizon de placement',
        minutes: 3,
        summary: 'Le temps transforme le risque.',
        blocks: [
          { kind: 'p', text: 'Sur un an, les actions peuvent perdre 30 %. Sur 15 ou 20 ans, les bonnes et mauvaises années se compensent largement : historiquement, les périodes de perte sur un portefeuille mondial diversifié de 15 ans ou plus ont été rares.' },
          { kind: 'list', items: ['Moins de 3 ans : livrets, fonds euros.', '3 à 8 ans : mélange actions / obligations / fonds euros.', 'Plus de 8–10 ans : une part importante en actions est envisageable.'] },
          { kind: 'callout', tone: 'tip', text: 'Regardez le « Risque de perte » dans le cône de probabilités : allongez la durée et observez-le fondre.' },
        ],
        takeaway: 'L’argent dont vous aurez besoin bientôt ne doit pas être en actions.',
        try: { label: 'Tester sur 5 ans puis 25 ans', params: { years: 5 }, tab: 'projection' },
      },
      {
        id: 'diversification',
        title: 'La diversification',
        minutes: 3,
        summary: 'Ne pas mettre tous ses œufs dans le même panier.',
        blocks: [
          { kind: 'p', text: 'Diversifier, c’est répartir son argent entre beaucoup d’entreprises, de secteurs, de pays et de types de placements. Si l’un chute, les autres amortissent.' },
          { kind: 'list', items: ['Entre entreprises : un ETF large plutôt que quelques actions.', 'Entre pays : un indice mondial plutôt que le seul CAC 40.', 'Entre classes d’actifs : actions + obligations + livrets.', 'Dans le temps : investir régulièrement plutôt qu’en une fois.'] },
        ],
        takeaway: 'La diversification est le seul « repas gratuit » de la finance : elle réduit le risque sans réduire forcément le rendement attendu.',
      },
      {
        id: 'monte-carlo',
        title: 'Lire le cône de probabilités',
        minutes: 3,
        summary: 'P10, P50, P90 : comprendre une fourchette.',
        blocks: [
          { kind: 'p', text: 'Personne ne connaît l’avenir. Le simulateur rejoue donc 500 avenirs possibles, chacun avec une suite aléatoire de bonnes et de mauvaises années cohérente avec la volatilité choisie. C’est la méthode de Monte-Carlo.' },
          { kind: 'list', items: ['P10 : scénario pessimiste. 90 % des avenirs simulés font mieux.', 'P50 : la médiane. Une chance sur deux de faire mieux.', 'P90 : scénario optimiste. Seulement 10 % des avenirs font mieux.'] },
          { kind: 'callout', tone: 'tip', text: 'Préparez-vous au P10, espérez le P50, ne comptez pas sur le P90.' },
        ],
        takeaway: 'Un bon plan reste acceptable même dans le scénario pessimiste.',
      },
    ],
  },
  {
    id: 'envelopes',
    title: 'Les enveloppes fiscales',
    subtitle: 'PEA, assurance-vie, CTO, PER : où placer ses ETF',
    level: 'Intermédiaire',
    lessons: [
      {
        id: 'envelopes',
        title: 'PEA, assurance-vie, CTO, PER',
        minutes: 5,
        summary: 'Le même placement peut être beaucoup moins taxé selon le « contenant ».',
        blocks: [
          { kind: 'p', text: 'Une enveloppe est un compte avec ses propres règles fiscales. On y loge des placements (ETF, fonds…). En France, quatre enveloppes dominent :' },
          { kind: 'list', items: ['PEA (Plan d’épargne en actions) : jusqu’à 150 000 € de versements, actions européennes et ETF éligibles. Après 5 ans, les gains ne supportent plus que les prélèvements sociaux (17,2 % jusqu’ici). Retrait avant 5 ans = clôture et flat tax, sauf exceptions.', 'Assurance-vie : très souple (fonds euros + unités de compte dont des ETF). Après 8 ans, abattement annuel de 4 600 € de gains (9 200 € pour un couple) sur les retraits, et avantages pour la transmission.', 'CTO (Compte-titres ordinaire) : tout est accessible, sans plafond, mais les gains sont soumis à la flat tax d’environ 30 % chaque année où vous vendez ou touchez des dividendes.', 'PER (Plan d’épargne retraite) : les versements peuvent être déduits du revenu imposable, mais l’argent est bloqué jusqu’à la retraite (sauf cas comme l’achat de la résidence principale).'] },
          { kind: 'callout', tone: 'warn', title: 'Les règles évoluent', text: 'Taux et plafonds sont fixés par la loi et changent régulièrement. Vérifiez les règles en vigueur sur service-public.fr ou impots.gouv.fr avant de décider.' },
        ],
        takeaway: 'Pour des ETF sur le long terme, le PEA est souvent l’enveloppe la plus avantageuse en France ; l’assurance-vie complète bien.',
        try: { label: 'Comparer PEA et CTO', params: { taxMode: 'pea' }, tab: 'compare', compareA: { label: 'Compte-titres', params: { taxMode: 'cto' }, labelB: 'PEA' } },
      },
    ],
  },
  {
    id: 'method',
    title: 'La méthode',
    subtitle: 'Investir sereinement, sans y passer ses week-ends',
    level: 'Débutant',
    lessons: [
      {
        id: 'dca',
        title: 'Investir chaque mois (DCA)',
        minutes: 3,
        summary: 'Un montant fixe, automatiquement, quoi qu’il arrive.',
        blocks: [
          { kind: 'p', text: 'Le DCA (Dollar Cost Averaging, ou investissement programmé) consiste à investir la même somme chaque mois. Quand les prix baissent, vous achetez plus de parts ; quand ils montent, moins. Votre prix d’achat se lisse.' },
          { kind: 'list', items: ['Pas besoin de deviner le « bon moment » — personne n’y arrive durablement.', 'Ça devient une habitude, comme un abonnement.', 'Les baisses deviennent des soldes plutôt que des sources d’angoisse.'] },
          { kind: 'callout', tone: 'tip', text: 'Mettez en place un virement automatique le lendemain de la paie : c’est la méthode la plus efficace contre la procrastination.' },
        ],
        takeaway: 'La régularité bat le timing : programmez vos versements et laissez faire le temps.',
      },
      {
        id: 'fees',
        title: 'Le poids des frais',
        minutes: 3,
        summary: '1 % par an, ça n’a l’air de rien…',
        blocks: [
          { kind: 'p', text: 'Les frais sont prélevés chaque année sur tout votre capital, pas seulement sur les gains. Ils réduisent donc aussi les intérêts composés.' },
          { kind: 'compare', a: 'Frais 0,2 %', b: 'Frais 2 %', rows: [{ label: 'Rendement brut', a: '7 %', b: '7 %' }, { label: 'Rendement net', a: '6,8 %', b: '5 %' }, { label: '300 €/mois, 30 ans', a: '≈ 350 k€', b: '≈ 250 k€' }] },
          { kind: 'p', text: 'Contrairement aux rendements, les frais sont certains. C’est le paramètre le plus facile à maîtriser.' },
        ],
        takeaway: 'Préférez des ETF et des courtiers à frais bas : chaque dixième de point compte sur 30 ans.',
        try: { label: 'Comparer 0,2 % et 2 % de frais', params: { feeRate: 0.2 }, tab: 'compare', compareA: { label: 'Fonds 2 %', params: { feeRate: 2 }, labelB: 'ETF 0,2 %' } },
      },
      {
        id: 'rebalancing',
        title: 'Rééquilibrer son portefeuille',
        minutes: 2,
        summary: 'Revenir à sa répartition cible une fois par an.',
        blocks: [
          { kind: 'p', text: 'Avec le temps, la partie qui a le plus monté prend trop de place. Rééquilibrer, c’est revenir à sa répartition prévue (par exemple 70 % actions / 30 % obligations), en orientant ses nouveaux versements vers la partie en retard.' },
          { kind: 'callout', tone: 'tip', text: 'Une fois par an suffit. Rééquilibrer via les nouveaux versements évite de vendre, donc de déclencher de l’impôt.' },
        ],
        takeaway: 'Rééquilibrer garde votre niveau de risque sous contrôle, sans effort.',
      },
      {
        id: 'four-percent',
        title: 'Vivre de son capital : la règle des 4 %',
        minutes: 3,
        summary: 'Combien retirer chaque année sans épuiser son épargne ?',
        blocks: [
          { kind: 'p', text: 'Des études américaines (dont l’étude « Trinity ») ont montré qu’un retraité retirant 4 % de son portefeuille la première année, puis le même montant ajusté de l’inflation, aurait rarement épuisé son capital en 30 ans.' },
          { kind: 'figures', items: [{ value: '25 ×', label: 'vos dépenses annuelles = capital visé à 4 %' }, { value: '600 k€', label: 'pour 2 000 €/mois de revenu' }, { value: '3–3,5 %', label: 'plus prudent pour 40 ans et plus' }] },
          { kind: 'callout', tone: 'warn', text: 'Une règle empirique, pas une garantie : fiscalité, frais et marchés futurs peuvent différer.' },
        ],
        takeaway: 'Pour viser un revenu, multipliez vos dépenses annuelles par 25 : c’est votre objectif.',
        try: { label: 'Objectif : 2 000 €/mois de rente', params: { withdrawalRate: 4 }, tab: 'goal', goal: 600_000 },
      },
      {
        id: 'mistakes',
        title: 'Les erreurs de débutant',
        minutes: 3,
        summary: 'Ce qui coûte le plus cher n’est souvent pas le marché.',
        blocks: [
          { kind: 'list', items: ['Vendre dans la panique lors d’une baisse.', 'Attendre « le bon moment » pour commencer — et ne jamais commencer.', 'Investir de l’argent dont on aura besoin dans 2 ans.', 'Courir après la performance passée ou les tendances du moment.', 'Payer des frais élevés sans le savoir.', 'Tout miser sur une seule entreprise, un seul pays ou une crypto.', 'Regarder son portefeuille tous les jours.', 'Croire aux promesses de rendement garanti élevé (arnaques).'] },
          { kind: 'callout', tone: 'tip', text: 'Un plan simple, écrit à l’avance (combien, où, combien de temps, que faire en cas de baisse), protège de presque toutes ces erreurs.' },
        ],
        takeaway: 'Le principal risque, c’est souvent nous-mêmes : un plan simple et automatique vaut mieux qu’un plan brillant abandonné.',
      },
    ],
  },
];

export const ALL_LESSONS: Lesson[] = MODULES.flatMap((m) => m.lessons);
export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(ALL_LESSONS.map((l) => [l.id, l]));
export const MODULE_OF: Record<string, LearnModule> = Object.fromEntries(
  MODULES.flatMap((m) => m.lessons.map((l) => [l.id, m] as const)),
);
