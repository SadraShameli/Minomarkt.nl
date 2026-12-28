import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228073500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "mollie_payment" drop constraint if exists "mollie_payment_method_check";`);
    this.addSql(`alter table if exists "mollie_payment" add constraint "mollie_payment_method_check" check ("method" in ('ideal', 'creditcard', 'bancontact', 'applepay', 'googlepay', 'paypal'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "mollie_payment" drop constraint if exists "mollie_payment_method_check";`);
    this.addSql(`alter table if exists "mollie_payment" add constraint "mollie_payment_method_check" check ("method" in ('ideal', 'creditcard', 'bancontact', 'applepay', 'paypal'));`);
  }

}
