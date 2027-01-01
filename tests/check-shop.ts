import path from 'node:path';

import { decryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { SQL } from 'bun';
import { z } from 'zod';

import { localAddress, readSetting } from './e2e/fixtures/settings.ts';

const Names = z.array(z.object({ name: z.string() }));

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

if (readMode() !== ShopMode.Local) {
    throw new Error('The release gate requires a local shop');
}
{
    await using shop = new SQL(localAddress('MEDUSA_DATABASE_URL').href, {
        max: 1,
    });
    await using site = new SQL(localAddress('PAYLOAD_DATABASE_URL').href, {
        max: 1,
    });
    await requireFixtures(shop, site);
}
const gate = Bun.spawn(['bun', 'run', 'check:shop'], {
    stdio: ['inherit', 'inherit', 'inherit'],
});
process.exitCode = await gate.exited;
