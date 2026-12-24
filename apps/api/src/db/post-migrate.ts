import pg from 'pg';
/** Runs after migrations as the owner: protects every tenant table and gives the application role its password. */
const url = process.env.MIGRATION_DATABASE_URL ?? 'postgresql://ps_owner:ps_owner@localhost:5432/poultrysaathi';
const password = process.env.APP_DB_PASSWORD ?? (process.env.NODE_ENV === 'production' ? null : 'ps_app'); if (!password) throw new Error('APP_DB_PASSWORD must be set in production');
const c = new pg.Client({ connectionString: url }); await c.connect();
await c.query('select ps_secure_tables()'); await c.query(`alter role ps_app login password ${pg.escapeLiteral(password)}`);
const { rows } = await c.query(`select t.table_name from information_schema.columns t join pg_class k on k.relname = t.table_name and k.relnamespace = 'public'::regnamespace where t.table_schema = 'public' and t.column_name = 'tenantId' and not k.relrowsecurity`);
await c.end(); if (rows.length) throw new Error(`Tables without row security: ${rows.map((r) => r.table_name).join(', ')}`); console.log('Database secured');
