import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227153500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_record" drop column if exists "withdrawal_asked_at";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "order_record" add column if not exists "withdrawal_asked_at" timestamptz null;`);
  }

}
