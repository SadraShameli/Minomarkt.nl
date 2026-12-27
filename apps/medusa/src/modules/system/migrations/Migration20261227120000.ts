import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227120000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_stock_below" ON "message" ("key") WHERE kind = 'stock_below' AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_message_stock_below";`);
  }

}
