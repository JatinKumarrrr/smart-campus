// Runs before the app is imported, so tests can never connect to smartcampus_dev.
// These are local-only test values, not real secrets.
export const TEST_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/smartcampus_test';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters';
process.env.PUBLIC_APP_URL = 'http://localhost:5173';
