import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261226230000 extends Migration {
    override async up(): Promise<void> {
        this.addSql('CREATE EXTENSION IF NOT EXISTS unaccent;');
        this.addSql(
            'CREATE TEXT SEARCH CONFIGURATION medusa_search_dutch (COPY = dutch);',
        );
        this.addSql(
            'ALTER TEXT SEARCH CONFIGURATION medusa_search_dutch ALTER MAPPING FOR hword, hword_part, word WITH unaccent, dutch_stem;',
        );
    }

    override async down(): Promise<void> {
        this.addSql(
            'DROP TEXT SEARCH CONFIGURATION IF EXISTS medusa_search_dutch;',
        );
    }
}
