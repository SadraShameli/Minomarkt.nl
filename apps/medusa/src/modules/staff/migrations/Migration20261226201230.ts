import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226201230 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "staff_account" drop constraint if exists "staff_account_telegram_user_id_unique";`);
    this.addSql(`alter table if exists "staff_member" drop constraint if exists "staff_member_user_id_unique";`);
    this.addSql(`alter table if exists "confirmation" drop constraint if exists "confirmation_code_hash_unique";`);
    this.addSql(`alter table if exists "action_log" drop constraint if exists "action_log_key_unique";`);
    this.addSql(`create table if not exists "action_log" ("id" text not null, "key" text not null, "person" text null, "role" text check ("role" in ('owner', 'staff')) null, "channel" text check ("channel" in ('dashboard', 'telegram', 'system')) not null, "action" text not null, "subject" text null, "result" text check ("result" in ('done', 'refused', 'cancelled', 'expired', 'failed')) not null, "details" jsonb null, "time" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "action_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_action_log_key_unique" ON "action_log" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_action_log_deleted_at" ON "action_log" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_action_log_time" ON "action_log" ("time") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_action_log_subject_time" ON "action_log" ("subject", "time") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_action_log_person_time" ON "action_log" ("person", "time") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_action_log_action_time" ON "action_log" ("action", "time") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "confirmation" ("id" text not null, "code_hash" text not null, "action" text not null, "subject" text null, "content" jsonb not null, "person" text not null, "expires_at" timestamptz not null, "used_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "confirmation_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_confirmation_code_hash_unique" ON "confirmation" ("code_hash") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_confirmation_deleted_at" ON "confirmation" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_confirmation_person_action_subject" ON "confirmation" ("person", "action", "subject") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_confirmation_expires_at" ON "confirmation" ("expires_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "staff_member" ("id" text not null, "user_id" text null, "email" text not null, "role" text check ("role" in ('owner', 'staff')) not null, "name" text not null, "on" boolean not null default true, "sessions_valid_after" timestamptz null, "last_sign_in_at" timestamptz null, "removed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "staff_member_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_staff_member_deleted_at" ON "staff_member" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_staff_member_user_id_unique" ON "staff_member" ("user_id") WHERE user_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_staff_member_email" ON "staff_member" ("email") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "staff_account" ("id" text not null, "staff_member_id" text not null, "telegram_user_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "staff_account_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_staff_account_staff_member_id" ON "staff_account" ("staff_member_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_staff_account_telegram_user_id_unique" ON "staff_account" ("telegram_user_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_staff_account_deleted_at" ON "staff_account" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "staff_account" add constraint "staff_account_staff_member_id_foreign" foreign key ("staff_member_id") references "staff_member" ("id") on update cascade;`);

    this.addSql(`
        create or replace function "keep_action_log"() returns trigger
        language plpgsql as $$
        begin
            if tg_op = 'TRUNCATE' then
                raise exception 'The action log cannot be emptied'
                    using errcode = 'insufficient_privilege';
            end if;
            if old."time" > now() - interval '7 years' then
                raise exception 'A row of the action log stays unchanged for 7 years'
                    using errcode = 'insufficient_privilege';
            end if;
            if tg_op = 'DELETE' then
                return old;
            end if;
            return new;
        end
        $$;
    `);
    this.addSql(`
        create trigger "action_log_keep_rows"
        before update or delete on "action_log"
        for each row execute function "keep_action_log"();
    `);
    this.addSql(`
        create trigger "action_log_keep_table"
        before truncate on "action_log"
        for each statement execute function "keep_action_log"();
    `);
  }

  override async down(): Promise<void> {
    this.addSql(
        'drop trigger if exists "action_log_keep_table" on "action_log";',
    );
    this.addSql(
        'drop trigger if exists "action_log_keep_rows" on "action_log";',
    );
    this.addSql('drop function if exists "keep_action_log"();');

    this.addSql(`alter table if exists "staff_account" drop constraint if exists "staff_account_staff_member_id_foreign";`);

    this.addSql(`drop table if exists "action_log" cascade;`);

    this.addSql(`drop table if exists "confirmation" cascade;`);

    this.addSql(`drop table if exists "staff_member" cascade;`);

    this.addSql(`drop table if exists "staff_account" cascade;`);
  }

}
