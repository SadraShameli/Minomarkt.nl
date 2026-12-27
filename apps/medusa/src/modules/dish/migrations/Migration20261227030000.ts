import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227030000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "dish_term" drop column if exists "drawing";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "dish_term" add column if not exists "drawing" text null;`);
  }

}
