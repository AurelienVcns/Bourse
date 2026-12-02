/**
 * Plain-language explanations attached to every statistic of the simulator.
 * Each one answers "what is this number?" and "how should I read it?", and can point to a
 * lesson of the "Apprendre" view for more depth.
 */
export interface Hint {
  title: string;
  /** One or two short paragraphs, no jargon left unexplained. */
  body: string[];
  /** Optional reading tip ("Bon repère : …"). */
  tip?: string;
  /** Lesson id in the "Apprendre" view. */
  lesson?: string;
}

export const HINTS = {
  finalWealth: {
    title: 'Patrimoine final estimé',
    body: [
      'La somme que vous auriez à la fin de la durée choisie : tout ce que vous avez versé, plus les intérêts et plus-values, moins les frais (et moins l’impôt si une enveloppe fiscale est choisie).',
      'C’est le scénario « moyen » : chaque année rapporte exactement le rendement moyen indiqué. En vrai, les marchés montent et descendent — regardez le cône de probabilités pour voir la fourchette réaliste.',
    ],
    lesson: 'compound',
  },
  irr: {
    title: 'Rendement net annualisé',
    body: [
      'Le gain moyen par an de votre argent, une fois les frais retirés. Il tient compte du fait que vos versements arrivent au fil du temps (on parle de TRI, taux de rendement interne).',
    ],
    tip: 'Bon repère : un livret réglementé rapporte souvent 1,5 à 3 %/an ; un ETF actions mondial a fait en moyenne 6 à 8 %/an sur très longue période, sans aucune garantie.',
    lesson: 'risk-return',
  },
  realEuros: {
    title: 'Euros d’aujourd’hui (inflation)',
    body: [
      'Avec l’inflation, 100 € dans 25 ans achèteront moins de choses que 100 € aujourd’hui. Ce chiffre traduit le résultat en pouvoir d’achat actuel, pour comparer avec ce que vous connaissez.',
    ],
    tip: 'Avec 2 % d’inflation par an, les prix doublent environ tous les 35 ans.',
    lesson: 'inflation',
  },
  fees: {
    title: 'Frais cumulés',
    body: [
      'Tout ce que les frais de gestion vous auront coûté sur la période, y compris les gains que cet argent aurait produits s’il était resté investi.',
      '1 % de frais par an paraît peu, mais sur 30 ans cela peut amputer le capital final de 20 % ou plus.',
    ],
    tip: 'Un ETF coûte souvent 0,1 à 0,4 %/an, un fonds classique de banque 1,5 à 2,5 %/an.',
    lesson: 'fees',
  },
  tax: {
    title: 'Fiscalité de sortie',
    body: [
      'L’impôt payé sur les gains si vous retirez tout à la fin. Il dépend de l’enveloppe : sur un PEA de plus de 5 ans, seuls les prélèvements sociaux s’appliquent ; sur un compte-titres (CTO), la « flat tax » d’environ 30 %.',
      'Seuls les gains sont taxés, jamais l’argent que vous avez versé.',
    ],
    lesson: 'envelopes',
  },
  gains: {
    title: 'Plus-value générée',
    body: [
      'L’argent « gagné » : patrimoine final moins tout ce que vous avez versé de votre poche. C’est le travail des intérêts composés.',
      'Le multiplicateur (×2,5 par exemple) indique combien chaque euro versé est devenu en moyenne.',
    ],
    lesson: 'compound',
  },
  interestPace: {
    title: 'Rythme des intérêts',
    body: [
      'Ce que votre épargne rapporte toute seule sur l’année en cours, ramené par jour. Plus le capital grossit, plus ce chiffre accélère : c’est l’effet boule de neige.',
    ],
    lesson: 'compound',
  },
  tippingPoint: {
    title: 'Point de bascule',
    body: [
      'L’année où les intérêts produits en un an dépassent ce que vous versez vous-même en un an. À partir de là, votre argent travaille plus que vous.',
    ],
    tip: 'Plus on commence tôt, plus ce moment arrive vite : c’est pour cela que le temps compte plus que le montant.',
    lesson: 'compound',
  },
  income: {
    title: 'Rente mensuelle (règle des 4 %)',
    body: [
      'Le revenu que vous pourriez retirer chaque mois sans (en principe) épuiser le capital. On retire chaque année un pourcentage fixe du patrimoine — 4 % est le repère classique, issu d’études américaines sur 30 ans de retraite.',
      'C’est un ordre de grandeur, pas une promesse : 3 à 3,5 % est plus prudent pour une très longue durée.',
    ],
    lesson: 'four-percent',
  },
  cone: {
    title: 'Cône de probabilités',
    body: [
      'Le simulateur rejoue 500 avenirs possibles en tirant au hasard des bonnes et mauvaises années (méthode de Monte-Carlo). On obtient une fourchette plutôt qu’un chiffre unique.',
      'P10 (pessimiste) : 9 avenirs sur 10 font mieux. P50 (médiane) : un sur deux fait mieux. P90 (optimiste) : seulement 1 sur 10 fait mieux.',
    ],
    tip: 'La médiane est souvent un peu sous le scénario moyen : quelques années exceptionnelles tirent la moyenne vers le haut.',
    lesson: 'monte-carlo',
  },
  lossRisk: {
    title: 'Risque de perte',
    body: [
      'La part des 500 avenirs simulés où vous finissez avec moins que ce que vous avez versé. Sur une longue durée avec un portefeuille diversifié, ce risque devient faible — mais rarement nul.',
    ],
    lesson: 'horizon',
  },
  volatility: {
    title: 'Volatilité',
    body: [
      'Mesure l’ampleur des variations d’une année sur l’autre. 15 % de volatilité signifie qu’une année « normale » peut s’écarter d’environ ±15 % de la moyenne, et qu’une mauvaise année peut faire bien pire.',
      'Plus de volatilité = plus d’espoir de gain à long terme, mais un trajet plus secoué.',
    ],
    lesson: 'risk-return',
  },
  allocation: {
    title: 'Allocation',
    body: [
      'La répartition de chaque versement entre actions (via ETF), obligations et livrets. C’est la décision qui influence le plus votre résultat et vos montagnes russes.',
    ],
    tip: 'Repère courant : plus l’horizon est long, plus la part en actions peut être élevée.',
    lesson: 'diversification',
  },
  probability: {
    title: 'Probabilité d’atteindre l’objectif',
    body: [
      'Sur 500 avenirs simulés, la part où vous atteignez (ou dépassez) votre objectif à la date prévue. 50 % = une chance sur deux.',
    ],
    tip: 'Visez 70 à 80 % si l’objectif est important : épargnez un peu plus ou allongez la durée.',
    lesson: 'monte-carlo',
  },
  requiredMonthly: {
    title: 'Effort mensuel nécessaire',
    body: [
      'Le versement mensuel qu’il faudrait pour atteindre l’objectif dans le scénario moyen, avec votre capital de départ, votre allocation et votre durée.',
    ],
    lesson: 'dca',
  },
  contributionGrowth: {
    title: 'Augmentation annuelle',
    body: [
      'De combien votre versement mensuel augmente chaque année, par exemple pour suivre vos augmentations de salaire. 2 % par an permet en général de garder le même effort réel malgré l’inflation.',
    ],
    lesson: 'dca',
  },
  inflation: {
    title: 'Inflation',
    body: [
      'La hausse moyenne des prix chaque année. Elle grignote le pouvoir d’achat de l’argent qui dort. La Banque centrale européenne vise environ 2 % par an.',
    ],
    lesson: 'inflation',
  },
  compounding: {
    title: 'Capitalisation',
    body: [
      'À quelle fréquence les gains sont réinvestis pour produire eux-mêmes des gains. Mensuelle ou annuelle : la différence est faible, l’essentiel est de ne pas retirer les gains.',
    ],
    lesson: 'compound',
  },
} satisfies Record<string, Hint>;

export type HintKey = keyof typeof HINTS;
