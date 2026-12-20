export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString("fr-FR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} Mo`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024).toLocaleString("fr-FR")} Ko`;
  }
  return `${bytes.toLocaleString("fr-FR")} o`;
}

export function toPercent(ratio: number | null | undefined): number | null {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return null;
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
}

