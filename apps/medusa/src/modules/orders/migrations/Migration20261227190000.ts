import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227190000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_order_record_asked_account";`);
    this.addSql(`alter table if exists "order_record" drop column if exists "wants_account";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "order_record" add column if not exists "wants_account" boolean not null default false;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_asked_account" ON "order_record" ("received_at") WHERE wants_account AND received_at IS NOT NULL AND deleted_at IS NULL;`);
  }

}
