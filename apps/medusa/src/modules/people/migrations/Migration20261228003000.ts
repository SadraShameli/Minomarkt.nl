import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228003000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "one_time_link" drop constraint if exists "one_time_link_kind_check";`);
    this.addSql(`alter table if exists "one_time_link" add constraint "one_time_link_kind_check" check ("kind" in ('sign_in', 'email_change', 'email_undo', 'set_password', 'claim_orders', 'newsletter', 'privacy', 'stock_alert', 'shop_mailbox', 'staff_invite'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`delete from "one_time_link" where "kind" = 'staff_invite';`);
    this.addSql(`alter table if exists "one_time_link" drop constraint if exists "one_time_link_kind_check";`);
    this.addSql(`alter table if exists "one_time_link" add constraint "one_time_link_kind_check" check ("kind" in ('sign_in', 'email_change', 'email_undo', 'set_password', 'claim_orders', 'newsletter', 'privacy', 'stock_alert', 'shop_mailbox'));`);
  }

}
