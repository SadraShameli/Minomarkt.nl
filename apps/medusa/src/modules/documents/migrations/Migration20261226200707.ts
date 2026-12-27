import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200707 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "document" drop constraint if exists "document_kind_number_unique";`);
    this.addSql(`create table if not exists "document" ("id" text not null, "number" text not null, "kind" text check ("kind" in ('receipt', 'refund_receipt', 'invoice')) not null, "order_id" text not null, "refund_id" text null, "replaces_number" text null, "buyer_company" jsonb null, "content" jsonb not null, "fingerprint" text not null, "made_on" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "document_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_document_deleted_at" ON "document" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_document_kind_number_unique" ON "document" ("kind", "number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_document_order_id_kind" ON "document" ("order_id", "kind") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_document_refund_id" ON "document" ("refund_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "document" cascade;`);
  }

}
