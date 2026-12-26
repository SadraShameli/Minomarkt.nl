import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227040000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_line_amount" add column if not exists "deposit_in_price_cents" integer not null default 0;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "order_line_amount" drop column if exists "deposit_in_price_cents";`);
  }

}
