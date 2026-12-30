import { migrations } from '@minomarkt/web/src/migrations/index';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';
import { drizzle } from '@payloadcms/db-postgres/drizzle/node-postgres';
import { SQL } from 'bun';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { makeEmptyDatabase, readPlace } from '../databases.ts';

const LANGUAGES = '20261227_104025_languages';
const logger = { info: vi.fn(), warn: vi.fn() };
const payload = { logger };
const TEXT = { root: { children: [], type: 'root' } };

type Database = ReturnType<typeof drizzle>;

let pool: Database['$client'];
let sql: SQL;
let db: MigrateUpArgs['db'];

async function migrate(way: 'down' | 'up', names: readonly string[]) {
    const context = Object.assign({ db } as MigrateUpArgs, { payload });
    for (const name of names) {
        const migration = migrations.find((one) => one.name === name);
        if (migration === undefined) {
            throw new Error(`There is no migration ${name}`);
        }
        await migration[way](context);
    }
}

function namesFrom(name: string): string[] {
    const names = migrations.map((migration) => migration.name);
    return names.slice(names.indexOf(name));
}

function namesBefore(name: string): string[] {
    const names = migrations.map((migration) => migration.name);
    return names.slice(0, names.indexOf(name));
}

async function read(query: string): Promise<unknown[]> {
    const rows: unknown[] = await sql.unsafe(query);
    return [...rows];
}

beforeAll(async () => {
    const address = await makeEmptyDatabase(readPlace());
    sql = new SQL(address, { max: 1 });
    const database = drizzle<Record<string, unknown>>(address);
    pool = database.$client;
    db = database;
    await migrate('up', namesBefore(LANGUAGES));
    await sql`
        INSERT INTO pages (id, title, text, meta_title, address)
        VALUES (1, 'Verzonnen pagina', ${TEXT}, 'Voor Google', 'verzonnen')
    `;
    await sql`
        INSERT INTO _pages_v (
            id, parent_id, version_title, version_text, version_address
        )
        VALUES (1, 1, 'Eerdere titel', ${TEXT}, 'vroeger')
    `;
    await sql`
        INSERT INTO pages_blocks_cart (id, _order, _parent_id, _path, title)
        VALUES ('blok', 1, 1, 'blocks', 'Mijn mandje')
    `;
    await sql`
        INSERT INTO footer (id, newsletter_title, newsletter_text)
        VALUES (1, 'Blijf op de hoogte', 'Af en toe iets lekkers.')
    `;
    await sql`
        INSERT INTO menu_designs (id, name, design, table_table_grill_title)
        VALUES (1, 'Tafelmenu', 'table', 'Van onze')
    `;
    await sql`
        INSERT INTO _menu_designs_v (
            id, parent_id, version_name, version_table_table_grill_title
        )
        VALUES (1, 1, 'Tafelmenu', 'Vroeger van de')
    `;
});

afterAll(async () => {
    await pool.end();
    await sql.close();
});

describe('the languages in the tables of Payload', () => {
    it('keep every Dutch word, also of an earlier version', async () => {
        await migrate('up', namesFrom(LANGUAGES));
        expect(logger.warn).toHaveBeenCalledWith(
            expect.stringContaining('there is no privacy page'),
        );
        expect(
            await read(`
                SELECT _locale, address, title, text, meta_title
                FROM pages_locales
            `),
        ).toMatchObject([
            {
                _locale: 'nl',
                address: 'verzonnen',
                meta_title: 'Voor Google',
                text: TEXT,
                title: 'Verzonnen pagina',
            },
        ]);
        expect(
            await read(`
                SELECT _locale, version_address, version_title
                FROM _pages_v_locales
            `),
        ).toMatchObject([
            {
                _locale: 'nl',
                version_address: 'vroeger',
                version_title: 'Eerdere titel',
            },
        ]);
        expect(
            await read('SELECT _locale, title FROM pages_blocks_cart_locales'),
        ).toMatchObject([{ _locale: 'nl', title: 'Mijn mandje' }]);
        expect(
            await read('SELECT _locale, newsletter_text FROM footer_locales'),
        ).toMatchObject([
            { _locale: 'nl', newsletter_text: 'Af en toe iets lekkers.' },
        ]);
        expect(
            await read(`
                SELECT _locale, table_table_grill_title, table_table_grill_accent
                FROM menu_designs_locales
            `),
        ).toMatchObject([
            {
                _locale: 'nl',
                table_table_grill_accent: 'grill.',
                table_table_grill_title: 'Van onze',
            },
        ]);
        expect(
            await read(`
                SELECT _locale, version_table_table_grill_title
                FROM _menu_designs_v_locales
            `),
        ).toMatchObject([
            {
                _locale: 'nl',
                version_table_table_grill_title: 'Vroeger van de',
            },
        ]);
    });

    it('put no Dutch word in another language', async () => {
        await sql`
            INSERT INTO pages_blocks_cart_locales (_locale, _parent_id)
            VALUES ('fa', 'blok')
        `;
        expect(
            await read(`
                SELECT title FROM pages_blocks_cart_locales
                WHERE _locale = 'fa'
            `),
        ).toMatchObject([{ title: null }]);
        await sql`DELETE FROM pages_blocks_cart_locales WHERE _locale = 'fa'`;
        await sql`
            INSERT INTO menu_designs_locales (_locale, _parent_id)
            VALUES ('fa', 1)
        `;
        expect(
            await read(`
                SELECT table_table_grill_accent FROM menu_designs_locales
                WHERE _locale = 'fa'
            `),
        ).toMatchObject([{ table_table_grill_accent: null }]);
        await sql`DELETE FROM menu_designs_locales WHERE _locale = 'fa'`;
    });

    it('go back with the Dutch words in their old place', async () => {
        await migrate('down', namesFrom(LANGUAGES).toReversed());
        expect(
            await read('SELECT address, title, text FROM pages'),
        ).toMatchObject([
            { address: 'verzonnen', text: TEXT, title: 'Verzonnen pagina' },
        ]);
        expect(await read('SELECT version_title FROM _pages_v')).toMatchObject([
            { version_title: 'Eerdere titel' },
        ]);
        expect(await read('SELECT title FROM pages_blocks_cart')).toMatchObject(
            [{ title: 'Mijn mandje' }],
        );
        expect(
            await read('SELECT table_table_grill_title FROM menu_designs'),
        ).toMatchObject([{ table_table_grill_title: 'Van onze' }]);
        expect(
            await read(`
                SELECT version_table_table_grill_title FROM _menu_designs_v
            `),
        ).toMatchObject([
            { version_table_table_grill_title: 'Vroeger van de' },
        ]);
    });
});
