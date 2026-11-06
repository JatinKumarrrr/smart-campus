import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const rootEnvPath = fileURLToPath(new URL('../../../.env', import.meta.url));

export const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  PUBLIC_APP_URL: z.url(),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  SEED_PASSWORD: z.string().min(1).optional(),
  UPLOAD_DIR: z.string().min(1).optional(),
});

// The error names the variables that failed but never prints their values, which may be secrets.
export function parseEnv(source) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment variables:\n  ${problems.join('\n  ')}`);
  }
  return result.data;
}

// Variables already set in the environment win over the file. Production has no .env file.
if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

export const env = parseEnv(process.env);
