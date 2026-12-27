import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227180000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "choice_group" drop column if exists "old_id";`);
    this.addSql(`alter table if exists "choice" drop column if exists "old_short_name";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "choice_group" add column if not exists "old_id" text null;`);
    this.addSql(`alter table if exists "choice" add column if not exists "old_short_name" text null;`);
  }

}
