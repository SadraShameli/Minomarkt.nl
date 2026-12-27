import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228100000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "customer_profile" add column if not exists "language" text not null default 'nl';`);
    this.addSql(`alter table if exists "privacy_request" add column if not exists "language" text not null default 'nl';`);
    this.addSql(`alter table if exists "stock_alert" add column if not exists "language" text not null default 'nl';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "customer_profile" drop column if exists "language";`);
    this.addSql(`alter table if exists "privacy_request" drop column if exists "language";`);
    this.addSql(`alter table if exists "stock_alert" drop column if exists "language";`);
  }

}
