const nfCache = new Map<string, Intl.NumberFormat>();

function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = nfCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max });
    nfCache.set(key, f);
  }
  return f;
}

/** "1 234 567" — French grouping with narrow no-break spaces. */
export function formatNumber(v: number, decimals = 0): string {
  if (!Number.isFinite(v)) return '—';
  const r = Math.abs(v) < 0.5 * Math.pow(10, -decimals) ? 0 : v;
  return nf(decimals, decimals).format(r);
}

/** "1 234 567 €" */
export function formatEuro(v: number, decimals = 0): string {
  return `${formatNumber(v, decimals)} €`;
}

/** Signed euro amount: "+12 300 €" / "−4 200 €". */
export function formatSignedEuro(v: number, decimals = 0): string {
  if (!Number.isFinite(v)) return '—';
  const sign = v > 0.5 ? '+' : v < -0.5 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(v), decimals)} €`;
}

/** Compact euro for axes and dense labels: "850 k€", "1,25 M€". */
export function formatEuroCompact(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  if (a >= 1e9) return `${sign}${nf(0, 2).format(a / 1e9)} Md€`;
  if (a >= 1e6) return `${sign}${nf(0, 2).format(a / 1e6)} M€`;
  if (a >= 1e4) return `${sign}${nf(0, 0).format(a / 1e3)} k€`;
  if (a >= 1e3) return `${sign}${nf(0, 1).format(a / 1e3)} k€`;
  return `${sign}${nf(0, 0).format(a)} €`;
}

/** "8,0 %" */
export function formatPercent(v: number, decimals = 1): string {
  if (!Number.isFinite(v)) return '—';
  return `${formatNumber(v, decimals)} %`;
}

export function formatSignedPercent(v: number, decimals = 1): string {
  if (!Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(v), decimals)} %`;
}

/** "×3,4" */
export function formatMultiplier(v: number, decimals = 1): string {
  if (!Number.isFinite(v)) return '—';
  return `×${formatNumber(v, decimals)}`;
}

export function formatYears(v: number): string {
  const whole = Math.floor(v + 1e-9);
  const months = Math.round((v - whole) * 12);
  if (months === 0) return `${whole} an${whole > 1 ? 's' : ''}`;
  if (whole === 0) return `${months} mois`;
  return `${whole} an${whole > 1 ? 's' : ''} ${months} mois`;
}

/**
 * Parses free-form French numeric input: "12 500", "12,5", "12.5k", "1,2 M", "150 €".
 * Returns null when nothing numeric can be read.
 */
export function parseLooseNumber(input: string): number | null {
  let s = input.trim().toLowerCase().replace(/[€%\s  ]/g, '');
  if (!s) return null;
  let mult = 1;
  if (s.endsWith('k')) {
    mult = 1e3;
    s = s.slice(0, -1);
  } else if (s.endsWith('m')) {
    mult = 1e6;
    s = s.slice(0, -1);
  }
  // Accept both comma and dot decimal separators; strip thousands dots like "12.500".
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  if (!/^[-+−]?\d*\.?\d+$/.test(s.replace('−', '-'))) return null;
  const v = Number(s.replace('−', '-'));
  return Number.isFinite(v) ? v * mult : null;
}

export const CURRENT_YEAR = new Date().getFullYear();
