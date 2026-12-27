import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228110000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "form_request" add column if not exists "language" text not null default 'nl';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "form_request" drop column if exists "language";`);
  }

}
