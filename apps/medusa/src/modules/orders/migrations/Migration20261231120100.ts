import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261231120100 extends Migration {
    override async up(): Promise<void> {
        this.addSql(
            'alter table "order_record" add column "contact_language" text',
        );
    }

    override async down(): Promise<void> {
        this.addSql(
            'alter table "order_record" drop column "contact_language"',
        );
    }
}
