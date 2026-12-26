import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200705 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "telegram_update" drop constraint if exists "telegram_update_bot_number_unique";`);
    this.addSql(`alter table if exists "telegram_session" drop constraint if exists "telegram_session_key_unique";`);
    this.addSql(`alter table if exists "telegram_card" drop constraint if exists "telegram_card_chat_id_order_id_unique";`);
    this.addSql(`alter table if exists "telegram_chat" drop constraint if exists "telegram_chat_bot_chat_id_unique";`);
    this.addSql(`create table if not exists "telegram_chat" ("id" text not null, "bot" text not null, "chat_id" text not null, "label" text not null, "topics" jsonb null, "events" text[] not null, "forms" text[] not null, "silent" boolean not null default false, "on" boolean not null default true, "last_fault" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "telegram_chat_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_chat_deleted_at" ON "telegram_chat" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_telegram_chat_bot_chat_id_unique" ON "telegram_chat" ("bot", "chat_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "telegram_card" ("id" text not null, "chat_id" text not null, "order_id" text not null, "message_id" integer not null, "fingerprint" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "telegram_card_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_card_chat_id" ON "telegram_card" ("chat_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_card_deleted_at" ON "telegram_card" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_telegram_card_chat_id_order_id_unique" ON "telegram_card" ("chat_id", "order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_card_order_id" ON "telegram_card" ("order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "telegram_session" ("id" text not null, "key" text not null, "content" jsonb not null, "expires_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "telegram_session_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_telegram_session_key_unique" ON "telegram_session" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_session_deleted_at" ON "telegram_session" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_session_expires_at" ON "telegram_session" ("expires_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "telegram_update" ("id" text not null, "bot" text not null, "number" integer not null, "content" jsonb not null, "received_at" timestamptz not null, "handled_at" timestamptz null, "attempts" integer not null default 0, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "telegram_update_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_update_deleted_at" ON "telegram_update" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_telegram_update_bot_number_unique" ON "telegram_update" ("bot", "number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_update_received_at" ON "telegram_update" ("received_at") WHERE handled_at IS NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_telegram_update_handled_at" ON "telegram_update" ("handled_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "telegram_card" add constraint "telegram_card_chat_id_foreign" foreign key ("chat_id") references "telegram_chat" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "telegram_card" drop constraint if exists "telegram_card_chat_id_foreign";`);

    this.addSql(`drop table if exists "telegram_chat" cascade;`);

    this.addSql(`drop table if exists "telegram_card" cascade;`);

    this.addSql(`drop table if exists "telegram_session" cascade;`);

    this.addSql(`drop table if exists "telegram_update" cascade;`);
  }

}
