let counter = 0;

export function createDeterministicId(prefix: string, now: Date): string {
  counter += 1;
  return `${prefix}_${now.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}_${counter}`;
}
