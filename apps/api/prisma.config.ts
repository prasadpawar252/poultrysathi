import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations run as the owner role. The application itself uses DATABASE_URL (a restricted role).
  datasource: { url: process.env.MIGRATION_DATABASE_URL ?? 'postgresql://ps_owner:ps_owner@localhost:5432/poultrysaathi' },
});
