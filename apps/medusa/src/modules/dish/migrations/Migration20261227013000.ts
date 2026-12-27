import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227013000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "dish_details" add column if not exists "related_address" text null, add column if not exists "related_new_tab" boolean not null default false;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "dish_details" drop column if exists "related_address", drop column if exists "related_new_tab";`);
  }

}
