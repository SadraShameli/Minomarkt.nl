import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_choice_group_position";`);
    this.addSql(`drop index if exists "IDX_choice_group_shown_when_group_id";`);
    this.addSql(`drop index if exists "IDX_choice_group_old_id";`);
    this.addSql(`drop index if exists "IDX_choice_available";`);
    this.addSql(`drop index if exists "IDX_choice_old_short_name";`);
    this.addSql(`drop index if exists "IDX_dish_choice_available";`);
  }

  override async down(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_position" ON "choice_group" ("position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_shown_when_group_id" ON "choice_group" ("shown_when_group_id") WHERE shown_when_group_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_old_id" ON "choice_group" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_available" ON "choice" ("available") WHERE available = false AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_old_short_name" ON "choice" ("old_short_name") WHERE old_short_name IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_available" ON "dish_choice" ("available") WHERE available = false AND deleted_at IS NULL;`);
  }

}
