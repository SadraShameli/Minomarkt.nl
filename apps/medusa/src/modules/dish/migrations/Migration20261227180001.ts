import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227180001 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "dish_term" drop column if exists "old_id";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "dish_term" add column if not exists "old_id" text null;`);
  }

}
