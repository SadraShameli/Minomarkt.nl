import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227213000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "chargeback" add column if not exists "lines" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "chargeback" drop column if exists "lines";`);
  }

}
