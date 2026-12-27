import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227100000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_updated_at" ON "order_record" ("updated_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_asked_account" ON "order_record" ("received_at") WHERE wants_account AND received_at IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_state_change_changed_at" ON "order_state_change" ("changed_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_order_record_updated_at";`);
    this.addSql(`drop index if exists "IDX_order_record_asked_account";`);
    this.addSql(`drop index if exists "IDX_order_state_change_changed_at";`);
  }

}
