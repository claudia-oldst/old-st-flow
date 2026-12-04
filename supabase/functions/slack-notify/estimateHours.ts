/** Round notification hours for display only, without padding trailing zeros. */
export function formatEstimateHours(hours: unknown): string {
  return String(Number(Number(hours).toFixed(2)));
}