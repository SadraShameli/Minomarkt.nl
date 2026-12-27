import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160007 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_points_entry_kind_created_at";`);
  }

  override async down(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_kind_created_at" ON "points_entry" ("kind", "created_at") WHERE deleted_at IS NULL;`);
  }

}
