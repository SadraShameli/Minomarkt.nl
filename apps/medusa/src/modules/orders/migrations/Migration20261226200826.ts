import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200826 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_record" drop constraint if exists "order_record_access_key_unique";`);
    this.addSql(`alter table if exists "order_record" drop constraint if exists "order_record_visible_number_unique";`);
    this.addSql(`alter table if exists "order_record" drop constraint if exists "order_record_order_id_unique";`);
    this.addSql(`alter table if exists "order_line_amount" drop constraint if exists "order_line_amount_line_item_id_part_unique";`);
    this.addSql(`create table if not exists "order_line_amount" ("id" text not null, "order_id" text not null, "line_item_id" text not null, "amount" integer not null, "name" text not null, "choices" jsonb null, "vat_rate" integer not null, "part" text check ("part" in ('goods', 'deposit')) not null, "gross_cents" integer not null, "package_cents" integer not null, "coupon_cents" integer not null, "points_cents" integer not null, "net_cents" integer not null, "vat_cents" integer not null, "deposit_in_price_cents" integer not null default 0, "refunded_amount" integer not null default 0, "refunded_gross_cents" integer not null default 0, "refunded_package_cents" integer not null default 0, "refunded_coupon_cents" integer not null default 0, "refunded_points_cents" integer not null default 0, "refunded_net_cents" integer not null default 0, "refunded_vat_cents" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_line_amount_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_line_amount_deleted_at" ON "order_line_amount" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_line_amount_line_item_id_part_unique" ON "order_line_amount" ("line_item_id", "part") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_line_amount_order_id" ON "order_line_amount" ("order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_note" ("id" text not null, "order_id" text not null, "text" text not null, "person" text null, "from_customer" boolean not null default false, "visible_to_customer" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_note_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_note_deleted_at" ON "order_note" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_note_order_id" ON "order_note" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_note_created_at" ON "order_note" ("created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_record" ("id" text not null, "order_id" text not null, "state" text check ("state" in ('waiting_for_payment', 'payment_expired', 'received', 'preparing', 'ready', 'picked_up', 'not_picked_up', 'cancel_requested', 'cancelled')) not null, "visible_number" integer not null, "access_key" text not null, "way_to_pay" text check ("way_to_pay" in ('online', 'cash')) not null, "channel" text check ("channel" in ('site', 'dashboard')) not null, "email_key" text null, "phone_key" text null, "origin" text check ("origin" in ('google_business', 'google_ads', 'search', 'instagram', 'facebook', 'tiktok', 'qr', 'email', 'reorder_link', 'campaign', 'referral', 'direct', 'admin', 'unknown')) null, "origin_detail" text null, "hold_until" timestamptz null, "preorder_day" text null, "review_notice" boolean not null default false, "review_objection" boolean not null default false, "handed_over_together" boolean not null default false, "measuring" jsonb null, "google_review_asked_at" timestamptz null, "wants_account" boolean not null default false, "withdrawal_asked_at" timestamptz null, "placed_at" timestamptz not null, "received_at" timestamptz null, "picked_up_at" timestamptz null, "ended_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_record_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_record_order_id_unique" ON "order_record" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_record_visible_number_unique" ON "order_record" ("visible_number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_record_access_key_unique" ON "order_record" ("access_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_deleted_at" ON "order_record" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_state" ON "order_record" ("state") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_email_key" ON "order_record" ("email_key") WHERE email_key IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_phone_key" ON "order_record" ("phone_key") WHERE phone_key IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_placed_at" ON "order_record" ("placed_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_received_at" ON "order_record" ("received_at") WHERE received_at IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_picked_up_at" ON "order_record" ("picked_up_at") WHERE picked_up_at IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_ended_at" ON "order_record" ("ended_at") WHERE ended_at IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_updated_at" ON "order_record" ("updated_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_asked_account" ON "order_record" ("received_at") WHERE wants_account AND received_at IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_state_change" ("id" text not null, "order_id" text not null, "from_state" text check ("from_state" in ('waiting_for_payment', 'payment_expired', 'received', 'preparing', 'ready', 'picked_up', 'not_picked_up', 'cancel_requested', 'cancelled')) null, "to_state" text check ("to_state" in ('waiting_for_payment', 'payment_expired', 'received', 'preparing', 'ready', 'picked_up', 'not_picked_up', 'cancel_requested', 'cancelled')) not null, "person" text null, "channel" text check ("channel" in ('site', 'dashboard', 'telegram', 'system')) not null, "changed_at" timestamptz not null, "cause" text check ("cause" in ('customer', 'staff', 'unpaid', 'refunded', 'changed')) null, "reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_state_change_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_state_change_deleted_at" ON "order_state_change" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_state_change_order_id_changed_at" ON "order_state_change" ("order_id", "changed_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_state_change_changed_at" ON "order_state_change" ("changed_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create function "keep_order_state_change"() returns trigger language plpgsql as $$
declare
  finished timestamptz;
begin
  if tg_op = 'DELETE' then
    select ended_at into finished from order_record where order_id = old.order_id;
    if date_trunc('year', finished at time zone 'Europe/Amsterdam') + interval '8 years' <= now() at time zone 'Europe/Amsterdam' then
      return old;
    end if;
  end if;
  raise exception 'order_state_change is never changed, and deleted only 7 years after the year in which its order ended' using errcode = 'restrict_violation';
end;
$$;`);
    this.addSql(`create trigger "keep_order_state_change" before update or delete on "order_state_change" for each row execute function "keep_order_state_change"();`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "order_line_amount" cascade;`);

    this.addSql(`drop table if exists "order_note" cascade;`);

    this.addSql(`drop table if exists "order_record" cascade;`);

    this.addSql(`drop table if exists "order_state_change" cascade;`);

    this.addSql(`drop function if exists "keep_order_state_change"();`);
  }

}
