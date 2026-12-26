import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227000500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "customer_profile" add column if not exists "last_sign_in_at" timestamptz null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "customer_profile" drop column if exists "last_sign_in_at";`);
  }

}
