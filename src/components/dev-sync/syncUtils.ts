import type { ValidationIssue } from '../../../vite-plugins/dev-sync';

export type SyncTab = 'diff' | 'validation' | 'shelf' | 'logs';

export function formatCompactValue(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return '—';
  if (typeof value === 'string') return value.length > 80 ? `"${value.slice(0, 77)}..."` : `"${value}"`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.length} elementi]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>);
    return `{${keys.slice(0, 4).join(', ')}${keys.length > 4 ? ', ...' : ''}}`;
  }
  return String(value);
}

export function formatDuration(startedAt: number | null, finishedAt: number | null): string | null {
  if (!startedAt) return null;
  const end = finishedAt ?? Date.now();
  const seconds = Math.max(0, (end - startedAt) / 1000);
  return `${seconds.toFixed(1)}s`;
}

export function extractIssueTarget(
  issue: ValidationIssue,
  modifiedFiles: string[],
): { file: string | null; id: string | null } {
  let file: string | null = typeof issue.file === 'string' && issue.file ? issue.file : null;
  if (!file) {
    const fileMatch = issue.message.match(/\(([a-zA-Z0-9._-]+\.json)\)/);
    if (fileMatch) {
      const baseName = fileMatch[1];
      file =
        modifiedFiles.find((f) => f.endsWith(`/${baseName}`) || f === `src/data/${baseName}`) ??
        `src/data/${baseName}`;
    }
  } else if (!file.startsWith('src/data/')) {
    file = modifiedFiles.find((f) => f.endsWith(`/${file}`) || f === `src/data/${file}`) ?? `src/data/${file}`;
  }

  let id: string | null =
    typeof issue.entityId === 'string' && issue.entityId
      ? issue.entityId
      : typeof issue.id === 'string' && issue.id
        ? issue.id
        : null;

  if (!id) {
    const idMatch = issue.message.match(/["']([^"']+)["']/);
    if (idMatch) id = idMatch[1];
  }

  return { file, id };
}

export function findReferencedShelfIds(
  issue: ValidationIssue,
  ownId: string | null,
  shelfIds: Set<string>,
): string[] {
  if (shelfIds.size === 0) return [];
  const matches = new Set<string>();
  const regex = /["']([a-z0-9_-]+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(issue.message)) !== null) {
    const candidate = m[1];
    if (candidate && candidate !== ownId && shelfIds.has(candidate)) {
      matches.add(candidate);
    }
  }
  return Array.from(matches);
}
