import { runnerImport } from 'vite';

const { module } = await runnerImport('./scripts/sync-run.ts');
await module.run();
