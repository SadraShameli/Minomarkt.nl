import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { decryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { RedisClient, SQL } from 'bun';
import { z } from 'zod';

import { readSetting } from './e2e/fixtures/settings.ts';

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
const Names = z.array(z.object({ name: z.string() }));

function localAddress(setting: string): URL {
    const address = new URL(readSetting(setting));
    if (!LOCAL.has(address.hostname)) {
        throw new Error(`${setting} must refer to the local test shop`);
    }
    return address;
}

async function requireMigrations(
    applied: unknown,
    pattern: string,
): Promise<void> {
    const known = new Set(Names.parse(applied).map(({ name }) => name));
    const missing: string[] = [];
    for await (const file of new Bun.Glob(pattern).scan('.')) {
        const name = path.basename(file, '.ts');
        if (!known.has(name)) {
            missing.push(name);
        }
    }
    if (missing.length > 0) {
        throw new Error(`Run bun run db:migrate first: ${missing.join(', ')}`);
    }
}

async function requireFixtures(shop: SQL, site: SQL): Promise<void> {
    await Promise.all([
        requireMigrations(
            await shop`select name from mikro_orm_migrations`,
            'apps/medusa/src/modules/*/migrations/Migration*.ts',
        ),
        requireMigrations(
            await site`select name from payload_migrations`,
            'apps/web/src/migrations/[0-9]*.ts',
        ),
    ]);
    const photos: unknown[] =
        await site`select id from site where social_photo_id is not null`;
    if (photos.length === 0) {
        throw new Error('The local shop needs its default social photo');
    }
    const selected = Names.parse(
        await site`
        select distinct text as name from pages_texts
        where path like 'blocks.%.dishes' and text like 'prod_%'
    `,
    );
    const products = Names.parse(
        await shop`
        select id as name from product where deleted_at is null
    `,
    );
    const ids = new Set(products.map(({ name }) => name));
    if (!selected.some(({ name }) => ids.has(name))) {
        throw new Error('Use matching Payload and Medusa menu snapshots');
    }
    const secrets = Names.parse(
        await shop`
        select encrypted_keys->>'webhookSecret' as name from setting
        where "group" = 'newsletter' and deleted_at is null
        and encrypted_keys->>'webhookSecret' is not null
    `,
    );
    for (const secret of secrets) {
        decryptText(secret.name, readSetting('SETTINGS_KEY'));
    }
}

async function withCopy(
    source: URL,
    work: (address: string) => Promise<void>,
): Promise<void> {
    const admin = new URL('/postgres', source);
    await using sql = new SQL(admin.href, { max: 1 });
    const name = `gate_${crypto.randomUUID().replaceAll('-', '')}`;
    const original = decodeURIComponent(source.pathname.slice(1));
    await sql`create database ${sql(name)} template ${sql(original)}`;
    try {
        await work(new URL('/' + name, source).href);
    } finally {
        await sql`drop database ${sql(name)} with (force)`;
    }
}

async function run(): Promise<void> {
    if (readMode() !== ShopMode.Local) {
        throw new Error('The release gate requires a local shop');
    }
    const medusa = localAddress('MEDUSA_DATABASE_URL');
    const payload = localAddress('PAYLOAD_DATABASE_URL');
    const redis = localAddress('REDIS_URL');
    redis.pathname = '/14';
    const browser = new RedisClient(redis.href);
    try {
        if (Number(await browser.send('DBSIZE', [])) !== 0) {
            throw new Error('Redis database 14 must be empty for the browser');
        }
        {
            await using shop = new SQL(medusa.href, { max: 1 });
            await using site = new SQL(payload.href, { max: 1 });
            await requireFixtures(shop, site);
        }
        const folder = await mkdtemp(path.join(tmpdir(), 'mino-check-'));
        try {
            await withCopy(medusa, (shop) =>
                withCopy(payload, async (site) => {
                    const gate = Bun.spawn(['bun', 'run', 'check:shop'], {
                        env: {
                            ...process.env,
                            MEDUSA_DATABASE_URL: shop,
                            PAYLOAD_DATABASE_URL: site,
                            MESSAGES_FOLDER: folder,
                            GATE_FOLDER: folder,
                            BROWSER_REDIS_URL: redis.href,
                        },
                        stdio: ['inherit', 'inherit', 'inherit'],
                    });
                    process.exitCode = await gate.exited;
                }),
            );
        } finally {
            await browser.send('FLUSHDB', []);
            await rm(folder, { recursive: true, force: true });
        }
    } finally {
        browser.close();
    }
}

await run();
