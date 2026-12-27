import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227180002 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_newsletter_signup_old_id_unique";`);
    this.addSql(`alter table if exists "newsletter_signup" drop column if exists "old_id";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "newsletter_signup" add column if not exists "old_id" text null;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_newsletter_signup_old_id_unique" ON "newsletter_signup" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);
  }

}
