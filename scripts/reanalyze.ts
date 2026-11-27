import './load-env';
import { prisma, UUID_PATTERN } from '../src/lib/db';
import { analyzePending, queueReanalysis, reanalyzeIncident } from '../src/lib/pipeline';

async function main(): Promise<void> {
  const target = process.argv[2];
  if (target && UUID_PATTERN.test(target)) {
    console.log(`ℹ️ ${target}: ${await reanalyzeIncident(target)}`);
    return;
  }
  const all = process.argv.includes('--all');
  const daysArg = process.argv.find((a) => a.startsWith('--days='))?.split('=')[1];
  const days = all ? undefined : Number(daysArg ?? 3);
  if (days !== undefined && (!Number.isFinite(days) || days <= 0)) {
    throw new Error('Usage: npm run reanalyze -- <incident-id> | --days=N | --all');
  }
  const queued = await queueReanalysis(days);
  console.log(`ℹ️ Queued ${queued} stories${days ? ` from the last ${days} day(s)` : ''} for re-analysis`);
  await analyzePending(Number.MAX_SAFE_INTEGER);
}

main()
  .then(() => prisma.$disconnect())
  .then(() => process.exit(0))
  .catch((error: Error) => {
    console.error('❌ Reanalyze failed:', error.message);
    process.exit(1);
  });
