import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261231120200 extends Migration {
    override async up(): Promise<void> {
        this.addSql(
            'alter table "newsletter_signup" add column "language" text',
        );
    }

    override async down(): Promise<void> {
        this.addSql(
            'alter table "newsletter_signup" drop column "language"',
        );
    }
}
