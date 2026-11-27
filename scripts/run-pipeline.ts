import './load-env';
import { prisma } from '../src/lib/db';
import { PIPELINE_STEPS, PipelineStep, runPipeline } from '../src/lib/pipeline';

function parseSteps(): PipelineStep[] {
  const arg = process.argv.find((a) => a.startsWith('--steps='));
  if (!arg) return PIPELINE_STEPS;
  const steps = arg.slice('--steps='.length).split(',').map((s) => s.trim()) as PipelineStep[];
  const invalid = steps.filter((s) => !PIPELINE_STEPS.includes(s));
  if (invalid.length) throw new Error(`Unknown step(s): ${invalid.join(', ')}. Valid: ${PIPELINE_STEPS.join(', ')}`);
  return steps;
}

runPipeline(parseSteps(), { backfill: process.argv.includes('--backfill') })
  .then(() => prisma.$disconnect())
  .then(() => process.exit(0))
  .catch((error: Error) => {
    console.error('❌ Pipeline failed:', error.message);
    process.exit(1);
  });
