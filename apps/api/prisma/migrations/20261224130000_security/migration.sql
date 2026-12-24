-- Restricted role used by the application. Its password is set by the release job, never stored in a migration.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ps_app') THEN CREATE ROLE ps_app NOLOGIN NOSUPERUSER NOBYPASSRLS; END IF; END $$;

CREATE FUNCTION ps_reject_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '% is append-only; add a correcting entry instead', TG_TABLE_NAME; END $$;

-- Idempotent. Run again after any migration that adds a table.
CREATE FUNCTION ps_secure_tables() RETURNS void LANGUAGE plpgsql AS $$
DECLARE t text;
BEGIN
  GRANT USAGE ON SCHEMA public TO ps_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ps_app;
  REVOKE ALL ON TABLE "_prisma_migrations" FROM ps_app;
  FOR t IN SELECT c.table_name FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.column_name = 'tenantId' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$CREATE POLICY tenant_isolation ON %I USING ("tenantId" = nullif(current_setting('app.tenant_id', true), '')::uuid OR current_setting('app.system', true) = 'on')$p$, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['AuditLog','BirdMovement','StockMovement','EggMovement','DeliveryEvent','Payment','LedgerEntry','IdempotencyKey'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS append_only ON %I', t);
    EXECUTE format('CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION ps_reject_change()', t);
    EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON %I FROM ps_app', t);
  END LOOP;
END $$;

-- Last line of defence for balances: even a bug in the application cannot store these.
ALTER TABLE "StockBalance" ADD CONSTRAINT ck_stock_not_negative CHECK ("quantity" >= 0 AND "reserved" >= 0 AND "reserved" <= "quantity");
ALTER TABLE "Batch" ADD CONSTRAINT ck_birds_not_negative CHECK ("liveCount" >= 0 AND "liveMale" >= 0 AND "liveFemale" >= 0 AND "initialCount" > 0);
ALTER TABLE "Batch" ADD CONSTRAINT ck_batch_dates CHECK ("placementDate" >= "hatchDate");
ALTER TABLE "Batch" ADD CONSTRAINT ck_male_no_egg_colour CHECK (NOT ("sex" = 'MALE' AND "eggShellColour" <> 'NOT_APPLICABLE'));
ALTER TABLE "EggLot" ADD CONSTRAINT ck_eggs_not_negative CHECK ("available" >= 0 AND "clean" >= 0 AND "available" <= "clean");
ALTER TABLE "ChickBatch" ADD CONSTRAINT ck_chicks_not_negative CHECK ("available" >= 0 AND "available" <= "quantity");
ALTER TABLE "DailyRecord" ADD CONSTRAINT ck_day_losses CHECK ("mortality" >= 0 AND "culls" >= 0 AND "mortality" + "culls" <= "openingBirds");
ALTER TABLE "Sale" ADD CONSTRAINT ck_sale_paid CHECK ("paidAmount" >= 0 AND "paidAmount" <= "total");
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT ck_receipt_paid CHECK ("paidAmount" >= 0 AND "paidAmount" <= "amount");
ALTER TABLE "Payslip" ADD CONSTRAINT ck_payslip_paid CHECK ("netPay" >= 0 AND "paidAmount" >= 0 AND "paidAmount" <= "netPay");
ALTER TABLE "EmployeeAdvance" ADD CONSTRAINT ck_advance CHECK ("recovered" >= 0 AND "recovered" <= "amount");

SELECT ps_secure_tables();
