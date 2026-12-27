import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160004 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_package_details_position";`);
    this.addSql(`drop index if exists "IDX_package_details_sales_rank";`);
  }

  override async down(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_details_position" ON "package_details" ("position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_details_sales_rank" ON "package_details" ("sales_rank") WHERE sales_rank IS NOT NULL AND deleted_at IS NULL;`);
  }

}
