import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { saveGroup } from '../settings/settings-page.ts';
import { OUTPUT_FOLDER } from './settings.ts';

const FILE = path.join(path.dirname(OUTPUT_FOLDER), '.env.mollie-key');
const TEST_KEY = 'test_verzonnenSleutelVanDeProefwinkel';

const Row = z
    .object({ kept: z.string().nullable() })
    .optional()
    .transform((row) => row?.kept ?? null);

async function readKept(): Promise<string | null> {
    return inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select "encrypted_keys"->>'mollieKey' as "kept" from "setting" where "group" = ${SettingGroup.Keys} and "deleted_at" is null`;
        return Row.parse(row);
    });
}

export async function useTestKey(owner: APIRequestContext): Promise<void> {
    if (!existsSync(FILE)) {
        await mkdir(path.dirname(FILE), { recursive: true });
        await writeFile(FILE, JSON.stringify({ kept: await readKept() }), {
            mode: 0o600,
        });
    }
    await saveGroup(
        { request: owner },
        SettingGroup.Keys,
        {},
        {
            mollieKey: TEST_KEY,
        },
    );
}

export async function putKeyBack(): Promise<void> {
    if (!existsSync(FILE)) {
        return;
    }
    const kept = Row.parse(JSON.parse(await readFile(FILE, 'utf8')));
    await inDatabase((sql) =>
        kept === null
            ? sql`update "setting" set "encrypted_keys" = "encrypted_keys" - 'mollieKey' where "group" = ${SettingGroup.Keys} and "deleted_at" is null`
            : sql`update "setting" set "encrypted_keys" = jsonb_set("encrypted_keys", '{mollieKey}', to_jsonb(${kept}::text)) where "group" = ${SettingGroup.Keys} and "deleted_at" is null`,
    );
    await rm(FILE);
}
