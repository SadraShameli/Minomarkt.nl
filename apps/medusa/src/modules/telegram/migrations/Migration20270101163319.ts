import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270101163319 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "telegram_chat" add column if not exists "alerts" text[] not null default '{orders,stock,customers,settings}';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "telegram_chat" drop column if exists "alerts";`);
  }

}
