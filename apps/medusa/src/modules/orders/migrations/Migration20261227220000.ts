import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227220000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create or replace function "keep_order_state_change"() returns trigger language plpgsql as $$
declare
  finished timestamptz;
begin
  if tg_op = 'DELETE' then
    select coalesce(
      kept.ended_at,
      (select booking.starts_at from pickup_booking booking where booking.order_id = kept.order_id and booking.state = 'active' and booking.deleted_at is null),
      kept.placed_at
    ) into finished from order_record kept where kept.order_id = old.order_id;
    if date_trunc('year', finished at time zone 'Europe/Amsterdam') + interval '8 years' <= now() at time zone 'Europe/Amsterdam' then
      return old;
    end if;
  end if;
  raise exception 'order_state_change is never changed, and deleted only 7 years after the year in which its order ended, or was to be picked up when it never ended' using errcode = 'restrict_violation';
end;
$$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`create or replace function "keep_order_state_change"() returns trigger language plpgsql as $$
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
  }

}
