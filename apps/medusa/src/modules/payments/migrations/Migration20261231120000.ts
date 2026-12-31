import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261231120000 extends Migration {
    override async up(): Promise<void> {
        this.addSql(
            'alter table "mollie_payment" add column "language" text',
        );
    }

    override async down(): Promise<void> {
        this.addSql(
            'alter table "mollie_payment" drop column "language"',
        );
    }
}
