import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160005 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_mollie_payment_state";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_updated_at" ON "mollie_payment" ("updated_at") WHERE deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_refund_record_change_id";`);
    this.addSql(`drop index if exists "IDX_refund_record_retry_of";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_updated_at" ON "refund_record" ("updated_at") WHERE deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_cash_payment_received_at";`);
    this.addSql(`drop index if exists "IDX_mollie_message_mollie_id";`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_refund_record_updated_at";`);
    this.addSql(`drop index if exists "IDX_mollie_payment_updated_at";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_state" ON "mollie_payment" ("state") WHERE state IN ('creating', 'open', 'pending') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_change_id" ON "refund_record" ("change_id") WHERE change_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_retry_of" ON "refund_record" ("retry_of") WHERE retry_of IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_received_at" ON "cash_payment" ("received_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_message_mollie_id" ON "mollie_message" ("mollie_id") WHERE deleted_at IS NULL;`);
  }

}
