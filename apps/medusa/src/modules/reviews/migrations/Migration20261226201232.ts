import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226201232 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "review_request" drop constraint if exists "review_request_order_id_unique";`);
    this.addSql(`alter table if exists "review" drop constraint if exists "review_old_id_unique";`);
    this.addSql(`alter table if exists "review" drop constraint if exists "review_order_line_id_unique";`);
    this.addSql(`create table if not exists "review" ("id" text not null, "dish_id" text not null, "order_line_id" text null, "customer_id" text null, "email_key" text null, "name" text null, "stars" integer null, "text" text null, "state" text check ("state" in ('waiting', 'approved', 'refused')) not null default 'waiting', "answer" text null, "person" text null, "received_at" timestamptz not null, "decided_at" timestamptz null, "answered_at" timestamptz null, "old_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "review_pkey" primary key ("id"), constraint review_check check (stars BETWEEN 1 AND 5));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_deleted_at" ON "review" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_dish_id_state" ON "review" ("dish_id", "state") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_state_received_at" ON "review" ("state", "received_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_review_order_line_id_unique" ON "review" ("order_line_id") WHERE order_line_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_customer_id" ON "review" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_email_key" ON "review" ("email_key") WHERE email_key IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_review_old_id_unique" ON "review" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "review_request" ("id" text not null, "order_id" text not null, "due_at" timestamptz null, "sent_at" timestamptz null, "state" text check ("state" in ('planned', 'sent', 'no_address', 'handed_over_together', 'no_consent', 'stopped')) not null default 'planned', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "review_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_review_request_order_id_unique" ON "review_request" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_request_deleted_at" ON "review_request" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_request_state_due_at" ON "review_request" ("state", "due_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "review" cascade;`);

    this.addSql(`drop table if exists "review_request" cascade;`);
  }

}
