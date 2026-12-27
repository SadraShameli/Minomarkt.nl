import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160002 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_dish_details_available";`);
    this.addSql(`drop index if exists "IDX_dish_details_preorder_day";`);
    this.addSql(`drop index if exists "IDX_dish_details_position";`);
    this.addSql(`drop index if exists "IDX_dish_details_sales_rank";`);
    this.addSql(`drop index if exists "IDX_dish_term_kind_position";`);
    this.addSql(`drop index if exists "IDX_dish_term_old_id";`);
  }

  override async down(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_available" ON "dish_details" ("available") WHERE available = false AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_preorder_day" ON "dish_details" ("preorder_day") WHERE preorder_day IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_position" ON "dish_details" ("position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_sales_rank" ON "dish_details" ("sales_rank") WHERE sales_rank IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_term_kind_position" ON "dish_term" ("kind", "position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_term_old_id" ON "dish_term" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);
  }

}
