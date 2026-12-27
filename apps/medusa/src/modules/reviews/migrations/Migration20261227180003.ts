import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227180003 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_review_old_id_unique";`);
    this.addSql(`alter table if exists "review" drop column if exists "old_id";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "review" add column if not exists "old_id" text null;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_review_old_id_unique" ON "review" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);
  }

}
