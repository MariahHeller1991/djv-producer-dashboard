import { runnerImport } from 'vite';

const { module } = await runnerImport('./scripts/email-run.ts');
await module.run();
