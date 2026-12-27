import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227190000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "message" add column if not exists "about" text[] not null default '{}';`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_about" ON "message" USING GIN ("about") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_message_about";`);
    this.addSql(`alter table if exists "message" drop column if exists "about";`);
  }

}
