import { execSync } from 'node:child_process';
/** Tests use the compiled app against a real PostgreSQL database that is emptied first. */
export default function setup() {
  const admin = process.env.TEST_ADMIN_URL ?? 'postgresql://ps_owner:ps_owner@localhost:5432/poultrysaathi_test';
  if (!/_test(\?|$)/.test(admin)) throw new Error('Refusing to reset a database whose name does not end in _test');
  Object.assign(process.env, { MIGRATION_DATABASE_URL: admin, DATABASE_URL: admin.replace(/\/\/[^@]+@/, '//ps_app:ps_app@'), LOGIN_ATTEMPTS_PER_MINUTE: '1000', REQUESTS_PER_MINUTE: '100000', STORAGE_DIR: '/tmp/ps-test-storage', LLM_PROVIDER: 'none' });
  execSync(`psql "${admin}" -v ON_ERROR_STOP=1 -q -c 'drop schema public cascade; create schema public'`, { stdio: 'pipe' });
  execSync('npx prisma migrate deploy && node dist/db/post-migrate.js', { stdio: 'pipe', env: process.env });
}
