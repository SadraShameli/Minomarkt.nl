import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200827 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "refund_record" drop constraint if exists "refund_record_mollie_refund_id_purpose_unique";`);
    this.addSql(`alter table if exists "refund_record" drop constraint if exists "refund_record_key_unique";`);
    this.addSql(`alter table if exists "mollie_payment" drop constraint if exists "mollie_payment_key_unique";`);
    this.addSql(`alter table if exists "mollie_payment" drop constraint if exists "mollie_payment_mollie_id_unique";`);
    this.addSql(`alter table if exists "chargeback" drop constraint if exists "chargeback_mollie_id_unique";`);
    this.addSql(`alter table if exists "cash_payment" drop constraint if exists "cash_payment_order_id_unique";`);
    this.addSql(`create table if not exists "cash_payment" ("id" text not null, "order_id" text not null, "payment_id" text not null, "amount_cents" integer not null, "received_at" timestamptz not null, "person" text not null, "taken_back_at" timestamptz null, "taken_back_by" text null, "taken_back_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cash_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_deleted_at" ON "cash_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cash_payment_order_id_unique" ON "cash_payment" ("order_id") WHERE taken_back_at IS NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_order_id_received_at" ON "cash_payment" ("order_id", "received_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_payment_id" ON "cash_payment" ("payment_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_received_at" ON "cash_payment" ("received_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "chargeback" ("id" text not null, "mollie_id" text not null, "mollie_payment_id" text not null, "amount_cents" integer not null, "charged_back_on" text not null, "reversed_on" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "chargeback_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_chargeback_mollie_id_unique" ON "chargeback" ("mollie_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_chargeback_deleted_at" ON "chargeback" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_chargeback_mollie_payment_id" ON "chargeback" ("mollie_payment_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_chargeback_charged_back_on" ON "chargeback" ("charged_back_on") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_chargeback_not_reversed" ON "chargeback" ("charged_back_on") WHERE reversed_on IS NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "mollie_message" ("id" text not null, "mollie_id" text not null, "received_at" timestamptz not null, "handled_at" timestamptz null, "attempts" integer not null default 0, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "mollie_message_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_message_deleted_at" ON "mollie_message" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_message_mollie_id" ON "mollie_message" ("mollie_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_message_received_at" ON "mollie_message" ("received_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_message_not_handled" ON "mollie_message" ("received_at") WHERE handled_at IS NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "mollie_payment" ("id" text not null, "mollie_id" text null, "order_id" text not null, "payment_session_id" text null, "payment_id" text null, "attempt" integer not null default 1, "method" text check ("method" in ('ideal', 'creditcard', 'bancontact', 'applepay', 'paypal')) null, "amount_cents" integer not null, "state" text check ("state" in ('creating', 'open', 'pending', 'paid', 'failed', 'canceled', 'expired', 'replaced')) not null default 'creating', "purpose" text check ("purpose" in ('order', 'difference')) not null default 'order', "key" text not null, "pay_address" text null, "can_be_closed" boolean not null default false, "outcome" text check ("outcome" in ('none', 'booked', 'paid_back', 'shown')) not null default 'none', "made_at" timestamptz null, "paid_at" timestamptz null, "ended_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "mollie_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mollie_payment_mollie_id_unique" ON "mollie_payment" ("mollie_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mollie_payment_key_unique" ON "mollie_payment" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_deleted_at" ON "mollie_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_order_id_attempt" ON "mollie_payment" ("order_id", "attempt") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_payment_session_id" ON "mollie_payment" ("payment_session_id") WHERE payment_session_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_payment_id" ON "mollie_payment" ("payment_id") WHERE payment_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_state" ON "mollie_payment" ("state") WHERE state IN ('creating', 'open', 'pending') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_outcome" ON "mollie_payment" ("outcome") WHERE outcome IN ('paid_back', 'shown') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_paid_at" ON "mollie_payment" ("paid_at") WHERE paid_at IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "refund_record" ("id" text not null, "order_id" text not null, "mollie_payment_id" text null, "cash_payment_id" text null, "refund_id" text null, "mollie_refund_id" text null, "purpose" text check ("purpose" in ('order', 'difference')) not null, "change_id" text null, "retry_of" text null, "amount_cents" integer not null, "way" text check ("way" in ('online', 'by_hand')) not null, "key" text not null, "state" text check ("state" in ('requested', 'waiting', 'at_mollie', 'done', 'failed')) not null default 'requested', "source" text check ("source" in ('staff', 'system', 'mollie_screen')) not null, "lines" jsonb null, "reason" text null, "person" text null, "requested_at" timestamptz not null, "tried_at" timestamptz null, "accepted_at" timestamptz null, "done_at" timestamptz null, "failed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "refund_record_pkey" primary key ("id"), constraint refund_record_one_payment check (num_nonnulls(mollie_payment_id, cash_payment_id) = 1));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_refund_record_key_unique" ON "refund_record" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_deleted_at" ON "refund_record" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_refund_record_mollie_refund_id_purpose_unique" ON "refund_record" ("mollie_refund_id", "purpose") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_order_id" ON "refund_record" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_mollie_payment_id" ON "refund_record" ("mollie_payment_id") WHERE mollie_payment_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_cash_payment_id" ON "refund_record" ("cash_payment_id") WHERE cash_payment_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_refund_id" ON "refund_record" ("refund_id") WHERE refund_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_change_id" ON "refund_record" ("change_id") WHERE change_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_retry_of" ON "refund_record" ("retry_of") WHERE retry_of IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_state" ON "refund_record" ("state") WHERE state IN ('requested', 'waiting', 'at_mollie') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_refund_record_requested_at" ON "refund_record" ("requested_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cash_payment" cascade;`);

    this.addSql(`drop table if exists "chargeback" cascade;`);

    this.addSql(`drop table if exists "mollie_message" cascade;`);

    this.addSql(`drop table if exists "mollie_payment" cascade;`);

    this.addSql(`drop table if exists "refund_record" cascade;`);
  }

}
