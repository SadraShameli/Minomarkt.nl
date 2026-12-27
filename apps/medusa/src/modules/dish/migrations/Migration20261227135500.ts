import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227135500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`delete from "local_address" where "is_current" = false;`);
    this.addSql(`alter table if exists "local_address" drop column if exists "is_current";`);
    this.addSql(`alter table if exists "dish_term" drop column if exists "reported_address";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "dish_term" add column if not exists "reported_address" text null;`);
    this.addSql(`alter table if exists "local_address" add column if not exists "is_current" boolean not null default true;`);
  }

}
