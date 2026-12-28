import { randomBytes } from 'node:crypto';

import {
    Login,
    openForMedusa,
    openForSite,
} from '@minomarkt/shop/scripts/database-logins';
import { SQL } from 'bun';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { copyPreparedDatabase, makeEmptyDatabase } from '../databases.ts';

const REFUSED = /permission denied|must be owner/;

const password = randomBytes(24).toString('hex');

let content: string;
let shop: string;
let medusa: SQL;
let site: SQL;

function signedInAs(login: Login, address: string): string {
    const own = new URL(address);
    own.username = login;
    own.password = password;
    return own.href;
}

async function askAs(login: Login, address: string): Promise<unknown> {
    await using sql = new SQL(signedInAs(login, address), { max: 1 });
    return await sql`select 1 as one`;
}

async function forget(login: Login, address: string): Promise<void> {
    await using owner = new SQL(address, { max: 1 });
    await owner`drop owned by ${owner(login)}`;
    await owner`drop role ${owner(login)}`;
}

beforeAll(async () => {
    const { place } = inject('preparedShop');
    content = await makeEmptyDatabase(place);
    shop = await copyPreparedDatabase(place);
    await using owner = new SQL(content, { max: 1 });
    await owner`create table pages (id serial primary key, title text)`;
    for (const _ of ['first deploy', 'second deploy']) {
        await openForSite({ address: content, password });
        await openForMedusa({ address: shop, password });
    }
    site = new SQL(signedInAs(Login.Site, content), { max: 1 });
    medusa = new SQL(signedInAs(Login.Medusa, shop), { max: 1 });
});

afterAll(async () => {
    await Promise.all([medusa.close(), site.close()]);
    await forget(Login.Site, content);
    await forget(Login.Medusa, shop);
});

describe('the login of the site', () => {
    it('reads and writes rows', async () => {
        await site`insert into pages (title) values ('Verzonnen')`;
        await site`update pages set title = 'Nieuw' where title = 'Verzonnen'`;
        const rows: unknown[] = await site`select title from pages`;
        expect([...rows]).toEqual([{ title: 'Nieuw' }]);
        await site`delete from pages`;
    });

    it.each([
        'create table extra (id int)',
        'create temporary table extra (id int)',
        'alter table pages add column extra int',
        'drop table pages',
        'truncate pages',
        'create role other',
        `copy pages to program 'true'`,
    ])('may not: %s', async (statement) => {
        await expect(site.unsafe(statement)).rejects.toThrow(REFUSED);
    });

    it('does not reach the database of Medusa', async () => {
        await expect(askAs(Login.Site, shop)).rejects.toThrow(REFUSED);
    });
});

describe('the login of Medusa', () => {
    it('moves the counter of the order numbers', async () => {
        await expect(
            medusa.unsafe(`
                select setval(counter, nextval(counter) + 100) from (
                    select pg_get_serial_sequence('"order"', 'display_id')
                        ::regclass as counter
                ) as numbers
            `),
        ).resolves.toHaveLength(1);
    });

    it('makes a search table and drops the one of the migration', async () => {
        const [made]: { name: string }[] = await medusa`
            select table_name as name from search_postgres_index limit 1
        `;
        const name = made?.name ?? '';
        expect(name).not.toBe('');
        await medusa`create table ${medusa(`${name}_next`)} (id text)`;
        await medusa`drop table ${medusa(name)}`;
        await medusa`drop table ${medusa(`${name}_next`)}`;
    });

    it.each([
        'alter table "action_log" disable trigger all',
        'drop table "order"',
        'truncate "setting"',
        'create role other',
        `copy "order" to program 'true'`,
    ])('may not: %s', async (statement) => {
        await expect(medusa.unsafe(statement)).rejects.toThrow(REFUSED);
    });

    it('does not reach the database of Payload', async () => {
        await expect(askAs(Login.Medusa, content)).rejects.toThrow(REFUSED);
    });
});
