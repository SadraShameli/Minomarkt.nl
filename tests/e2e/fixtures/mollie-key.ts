import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { KeysSettings } from '@minomarkt/shared/settings/keys';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { requireTestKey } from '@minomarkt/tests/money/test-key';
import type { APIRequestContext } from '@playwright/test';
import { Client } from 'mollie-api-typescript';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { saveGroup } from '../settings/settings-page.ts';
import { OUTPUT_FOLDER } from './settings.ts';

const FILE = path.join(
    process.env.GATE_FOLDER ?? path.dirname(OUTPUT_FOLDER),
    '.env.mollie-key',
);
const TEST_KEY = 'test_verzonnenSleutelVanDeProefwinkel';

const Row = z.object({
    kept: z.string().nullable(),
    profile: z.string().nullable().optional(),
});

async function readKept() {
    return inDatabase(async (sql) => {
        const [row] = await sql<unknown[]>`
            select encrypted_keys->>'mollieKey' as kept,
                   content->>'mollieProfileId' as profile
            from setting where "group" = ${SettingGroup.Keys}
            and deleted_at is null
        `;
        return Row.parse(row ?? { kept: null, profile: null });
    });
}

async function testProfile(key: string) {
    if (!mayLeave(OutsideService.Mollie, key)) {
        throw new Error('Cannot read a Mollie test profile in this mode');
    }
    const client = new Client({
        security: { apiKey: key },
        retryConfig: { strategy: 'none' },
        timeoutMs: 10_000,
    });
    const profile = await client.profiles.getCurrent().catch(() => {
        throw new Error('Cannot read the profile for MOLLIE_TEST_KEY');
    });
    return {
        mollieProfileId: KeysSettings.shape.mollieProfileId.parse(profile.id),
    };
}

export async function useTestKey(owner: APIRequestContext): Promise<void> {
    const mode = readMode();
    if (mode === ShopMode.Live) {
        throw new Error('Browser tests cannot change a live key');
    }
    const mollieKey =
        mode === ShopMode.Local
            ? TEST_KEY
            : requireTestKey(process.env.MOLLIE_TEST_KEY);
    if (!existsSync(FILE)) {
        await mkdir(path.dirname(FILE), { recursive: true });
        await writeFile(FILE, JSON.stringify(await readKept()), {
            mode: 0o600,
        });
    }
    const content = mode === ShopMode.Test ? await testProfile(mollieKey) : {};
    await saveGroup({ request: owner }, SettingGroup.Keys, content, {
        mollieKey,
    });
}

export async function putKeyBack(): Promise<void> {
    if (!existsSync(FILE)) {
        return;
    }
    const saved = await readFile(FILE, 'utf8');
    const { kept, profile } = Row.parse(JSON.parse(saved));
    await inDatabase(
        (sql) => sql`
        update setting set
            encrypted_keys = case
                when ${kept}::text is null then encrypted_keys - 'mollieKey'
                else jsonb_set(coalesce(encrypted_keys, '{}'::jsonb),
                    '{mollieKey}', to_jsonb(${kept}::text))
            end,
            content = case
                when ${profile === undefined} then content
                when ${profile ?? null}::text is null
                    then content - 'mollieProfileId'
                else jsonb_set(content, '{mollieProfileId}',
                    to_jsonb(${profile ?? null}::text))
            end
        where "group" = ${SettingGroup.Keys} and deleted_at is null
    `,
    );
    await rm(FILE);
}
