import { prisma } from './db';

export async function syncDue(key: string, minHours: number): Promise<boolean> {
  const state = await prisma.syncState.findUnique({ where: { key } });
  if (!state) return true;
  const waitHours = state.status === 'ok' ? minHours : Math.min(minHours, 1);
  return Date.now() - state.syncedAt.getTime() >= waitHours * 3600 * 1000;
}

export async function recordSync(key: string, status: 'ok' | 'failed', detail: string): Promise<void> {
  const data = { syncedAt: new Date(), status, detail: detail.slice(0, 500) };
  await prisma.syncState.upsert({ where: { key }, create: { key, ...data }, update: data });
}
