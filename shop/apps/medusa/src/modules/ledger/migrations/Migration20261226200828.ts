import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200828 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "vat_rate" drop constraint if exists "vat_rate_class_valid_from_unique";`);
    this.addSql(`alter table if exists "amount_row" drop constraint if exists "amount_row_source_id_kind_vat_rate_part_unique";`);
    this.addSql(`create table if not exists "amount_row" ("id" text not null, "order_id" text not null, "kind" text check ("kind" in ('sale', 'change', 'refund', 'refund_failed', 'chargeback', 'chargeback_reversed', 'reversed')) not null, "source_id" text not null, "vat_rate" integer not null, "part" text check ("part" in ('goods', 'deposit')) not null, "gross_cents" integer not null, "package_cents" integer not null, "coupon_cents" integer not null, "points_cents" integer not null, "net_cents" integer not null, "base_cents" integer not null, "vat_cents" integer not null, "booked_on" text not null, "tax_day" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "amount_row_pkey" primary key ("id"), constraint amount_row_net_of_discounts check (net_cents = gross_cents - package_cents - coupon_cents - points_cents), constraint amount_row_net_of_vat check (net_cents = base_cents + vat_cents));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_amount_row_deleted_at" ON "amount_row" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_amount_row_source_id_kind_vat_rate_part_unique" ON "amount_row" ("source_id", "kind", "vat_rate", "part") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_amount_row_order_id" ON "amount_row" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_amount_row_booked_on" ON "amount_row" ("booked_on") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_amount_row_tax_day" ON "amount_row" ("tax_day") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "vat_rate" ("id" text not null, "class" text check ("class" in ('low', 'high')) not null, "rate" integer not null, "valid_from" text not null, "person" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "vat_rate_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_vat_rate_deleted_at" ON "vat_rate" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_vat_rate_class_valid_from_unique" ON "vat_rate" ("class", "valid_from") WHERE deleted_at IS NULL;`);

    this.addSql(`create function "keep_amount_row"() returns trigger language plpgsql as $$
declare
  finished timestamptz;
begin
  if tg_op = 'DELETE' then
    select ended_at into finished from order_record where order_id = old.order_id;
    if date_trunc('year', finished at time zone 'Europe/Amsterdam') + interval '8 years' <= now() at time zone 'Europe/Amsterdam' then
      return old;
    end if;
  end if;
  raise exception 'amount_row is never changed, and deleted only 7 years after the year in which its order ended' using errcode = 'restrict_violation';
end;
$$;`);
    this.addSql(`create trigger "keep_amount_row" before update or delete on "amount_row" for each row execute function "keep_amount_row"();`);

    this.addSql(`insert into "vat_rate" ("id", "class", "rate", "valid_from") values ('vatrate_low_2019', 'low', 900, '2019-01-01'), ('vatrate_high_2012', 'high', 2100, '2012-10-01');`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "amount_row" cascade;`);

    this.addSql(`drop table if exists "vat_rate" cascade;`);

    this.addSql(`drop function if exists "keep_amount_row"();`);
  }

}
