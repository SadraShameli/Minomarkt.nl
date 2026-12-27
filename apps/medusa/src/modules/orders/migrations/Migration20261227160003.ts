import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160003 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_note_created_at" ON "order_note" ("created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_order_state_change_to_state_changed_at";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_state_change_changed_at" ON "order_state_change" ("changed_at") WHERE deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_order_record_hold_until";`);
    this.addSql(`drop index if exists "IDX_order_record_preorder_day";`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_order_state_change_changed_at";`);
    this.addSql(`drop index if exists "IDX_order_note_created_at";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_state_change_to_state_changed_at" ON "order_state_change" ("to_state", "changed_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_hold_until" ON "order_record" ("hold_until") WHERE hold_until IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_preorder_day" ON "order_record" ("preorder_day") WHERE preorder_day IS NOT NULL AND deleted_at IS NULL;`);
  }

}
