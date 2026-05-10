export function formatEuro(n: number | null | undefined): string {
  if (n === null || n === undefined || isNaN(n as number)) return '€0';
  return '€' + Math.round(n).toLocaleString();
}

export function daysBetween(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr).getTime();
  if (isNaN(d)) return null;
  return Math.floor((Date.now() - d) / 86400000);
}

export function runwayColor(months: number): string {
  if (months < 1) return '#E24B4A';
  if (months <= 3) return '#EF9F27';
  return '#1D9E75';
}

export function clientHealthColor(status: string, daysSinceContact: number | null): string {
  if (status === 'lost') return '#E24B4A';
  if (status === 'quiet') return '#EF9F27';
  if (daysSinceContact !== null && daysSinceContact > 14) return '#EF9F27';
  return '#1D9E75';
}
