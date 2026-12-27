import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227170000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "staff_member" add column if not exists "asked_email" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "staff_member" drop column if exists "asked_email";`);
  }

}
