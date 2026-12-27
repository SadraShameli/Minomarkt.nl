import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227050000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "pickup_day" add column if not exists "closed_at" timestamptz null;`);
    this.addSql(`update "pickup_day" set "closed_at" = "updated_at" where "closed" and "closed_at" is null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "pickup_day" drop column if exists "closed_at";`);
  }

}
