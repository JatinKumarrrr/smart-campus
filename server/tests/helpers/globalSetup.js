import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TEST_DATABASE_URL } from './setupEnv.js';

const prismaCli = fileURLToPath(
  new URL('../../../node_modules/prisma/build/index.js', import.meta.url),
);
const schema = fileURLToPath(new URL('../../prisma/schema.prisma', import.meta.url));

// Brings smartcampus_test up to date once before the test run. Never resets anything.
export default function globalSetup() {
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy', '--schema', schema], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
}
