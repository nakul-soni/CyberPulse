import './load-env';
import cron from 'node-cron';
import { prisma } from '../src/lib/db';
import { runPipeline } from '../src/lib/pipeline';

const SCHEDULE = process.env.PIPELINE_CRON_SCHEDULE || process.env.INGESTION_CRON_SCHEDULE || '0 */3 * * *';

let running = false;

async function tick(): Promise<void> {
  if (running) {
    console.log('ℹ️ Previous run still in progress, skipping');
    return;
  }
  running = true;
  try {
    await runPipeline();
  } catch (error: unknown) {
    console.error('❌ Pipeline run failed:', error instanceof Error ? error.message : error);
  } finally {
    running = false;
  }
}

function main(): void {
  if (!cron.validate(SCHEDULE)) throw new Error(`Invalid cron schedule: ${SCHEDULE}`);
  console.log(`🚀 CyberPulse worker running on schedule "${SCHEDULE}"`);
  cron.schedule(SCHEDULE, () => void tick());
  if (process.env.RUN_INGESTION_ON_STARTUP === 'true') void tick();
}

const shutdown = (): void => {
  console.log('👋 Shutting down worker');
  prisma.$disconnect().finally(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main();
