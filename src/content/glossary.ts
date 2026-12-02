export interface GlossaryEntry {
  term: string;
  definition: string;
  lesson?: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'Action', definition: 'Part du capital d’une entreprise. Donne droit à une partie des bénéfices (dividendes) et suit la valeur de l’entreprise.', lesson: 'stocks' },
  { term: 'Allocation', definition: 'Répartition de son argent entre différents types de placements (actions, obligations, livrets…).', lesson: 'diversification' },
  { term: 'Assurance-vie', definition: 'Enveloppe d’épargne souple, fiscalement avantageuse après 8 ans, qui peut contenir un fonds euros et des unités de compte.', lesson: 'envelopes' },
  { term: 'Capitalisant', definition: 'Se dit d’un ETF qui réinvestit automatiquement les dividendes reçus au lieu de les verser.', lesson: 'etf-choose' },
  { term: 'CTO', definition: 'Compte-titres ordinaire : enveloppe sans plafond ni restriction, mais sans avantage fiscal (flat tax sur les gains).', lesson: 'envelopes' },
  { term: 'DCA', definition: 'Investissement programmé : investir un montant fixe à intervalle régulier pour lisser son prix d’achat.', lesson: 'dca' },
  { term: 'Distribuant', definition: 'Se dit d’un ETF qui verse les dividendes sur votre compte au lieu de les réinvestir.', lesson: 'etf-choose' },
  { term: 'Diversification', definition: 'Répartir son argent entre de nombreux placements pour qu’une mauvaise nouvelle isolée pèse peu.', lesson: 'diversification' },
  { term: 'Dividende', definition: 'Part des bénéfices qu’une entreprise verse à ses actionnaires, en général une ou plusieurs fois par an.', lesson: 'stocks' },
  { term: 'ETF', definition: 'Fonds coté en Bourse qui reproduit un indice (ex. MSCI World). Diversifié et peu coûteux. Aussi appelé tracker.', lesson: 'etf-basics' },
  { term: 'Épargne de précaution', definition: 'Somme disponible immédiatement et sans risque pour faire face aux imprévus, souvent 3 à 6 mois de dépenses.', lesson: 'emergency' },
  { term: 'Flat tax (PFU)', definition: 'Prélèvement forfaitaire unique d’environ 30 % sur les revenus du capital (impôt + prélèvements sociaux).', lesson: 'envelopes' },
  { term: 'Fonds euros', definition: 'Support d’assurance-vie à capital garanti (hors frais), au rendement modeste et peu volatil.', lesson: 'savings-accounts' },
  { term: 'Frais de gestion (TER)', definition: 'Pourcentage prélevé chaque année par un fonds sur l’argent investi. Environ 0,1–0,4 % pour un ETF.', lesson: 'fees' },
  { term: 'Indice', definition: 'Panier d’entreprises servant à mesurer un marché (CAC 40, S&P 500, MSCI World…).', lesson: 'indices' },
  { term: 'Inflation', definition: 'Hausse générale des prix, qui réduit le pouvoir d’achat de l’argent au fil du temps.', lesson: 'inflation' },
  { term: 'Intérêts composés', definition: 'Mécanisme par lequel les gains, réinvestis, produisent à leur tour des gains : l’effet boule de neige.', lesson: 'compound' },
  { term: 'Krach', definition: 'Chute brutale et importante des marchés, souvent de plus de 20 % en peu de temps.', lesson: 'crashes' },
  { term: 'Livret A', definition: 'Livret d’épargne réglementé, garanti par l’État, sans impôt, plafonné à 22 950 €.', lesson: 'savings-accounts' },
  { term: 'Médiane (P50)', definition: 'Valeur du milieu : la moitié des scénarios simulés font mieux, l’autre moitié moins bien.', lesson: 'monte-carlo' },
  { term: 'Monte-Carlo', definition: 'Méthode qui simule des centaines d’avenirs aléatoires pour estimer une fourchette de résultats probables.', lesson: 'monte-carlo' },
  { term: 'MSCI World', definition: 'Indice d’environ 1 400 grandes entreprises de 23 pays développés. Base de nombreux ETF « Monde ».', lesson: 'indices' },
  { term: 'Obligation', definition: 'Titre de dette : vous prêtez à un État ou une entreprise qui vous verse des intérêts puis vous rembourse.', lesson: 'bonds' },
  { term: 'PEA', definition: 'Plan d’épargne en actions : jusqu’à 150 000 € de versements, gains exonérés d’impôt sur le revenu après 5 ans (prélèvements sociaux dus).', lesson: 'envelopes' },
  { term: 'PER', definition: 'Plan d’épargne retraite : versements déductibles des revenus imposables, argent bloqué jusqu’à la retraite sauf exceptions.', lesson: 'envelopes' },
  { term: 'Percentile (P10, P90)', definition: 'P10 : 10 % des scénarios font moins bien (pessimiste). P90 : 10 % font mieux (optimiste).', lesson: 'monte-carlo' },
  { term: 'Plus-value', definition: 'Gain réalisé : différence entre le prix de vente (ou la valeur actuelle) et le prix d’achat.', lesson: 'compound' },
  { term: 'Prélèvements sociaux', definition: 'Contributions (CSG, CRDS…) prélevées sur les revenus du capital, y compris dans un PEA de plus de 5 ans.', lesson: 'envelopes' },
  { term: 'Rééquilibrage', definition: 'Ramener son portefeuille à la répartition prévue quand les marchés l’en ont éloigné.', lesson: 'rebalancing' },
  { term: 'Règle des 4 %', definition: 'Repère selon lequel on peut retirer 4 % de son capital par an (ajusté de l’inflation) pendant ~30 ans.', lesson: 'four-percent' },
  { term: 'Règle de 72', definition: '72 divisé par le rendement annuel ≈ nombre d’années pour doubler son capital.', lesson: 'compound' },
  { term: 'Rendement réel', definition: 'Rendement après déduction de l’inflation : ce que vous gagnez vraiment en pouvoir d’achat.', lesson: 'inflation' },
  { term: 'S&P 500', definition: 'Indice des 500 plus grandes entreprises américaines.', lesson: 'indices' },
  { term: 'TRI', definition: 'Taux de rendement interne : rendement annuel moyen qui tient compte des dates de chaque versement.', lesson: 'risk-return' },
  { term: 'Volatilité', definition: 'Ampleur des variations de prix d’un placement. Plus elle est élevée, plus le trajet est mouvementé.', lesson: 'risk-return' },
];
