import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227191000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_record" drop column if exists "review_objection";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "order_record" add column if not exists "review_objection" boolean not null default false;`);
  }

}
