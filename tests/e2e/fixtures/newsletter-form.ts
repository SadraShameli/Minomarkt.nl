import { existsSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { NEWSLETTER_ANCHOR } from '@minomarkt/web/src/features/requests/form-names';
import { type APIRequestContext, expect } from '@playwright/test';
import { z } from 'zod';

import { OUTPUT_FOLDER, readSetting } from './settings.ts';

const FILE = path.join(
    process.env.GATE_FOLDER ?? path.dirname(OUTPUT_FOLDER),
    '.env.newsletter-form',
);
const FOOTER = '/api/globals/footer';

const Footer = z.object({ newsletterForm: z.boolean().nullish() });

function siteAddress(address: string): string {
    return new URL(address, readSetting('SITE_ADDRESS')).href;
}

export async function showNewsletterForm(
    owner: APIRequestContext,
): Promise<void> {
    const headers = { origin: new URL(siteAddress('/')).origin };
    const present = await owner.get(siteAddress(`${FOOTER}?depth=0`), {
        headers,
    });
    expect(present.ok(), `${FOOTER}: ${present.status()}`).toBe(true);
    if (Footer.parse(await present.json()).newsletterForm === true) {
        return;
    }
    await writeFile(FILE, '');
    const saved = await owner.post(siteAddress(FOOTER), {
        data: { _status: 'published', newsletterForm: true },
        headers,
    });
    expect(saved.ok(), await saved.text()).toBe(true);
    await expect
        .poll(async () => (await owner.get(siteAddress('/contact/'))).text())
        .toContain(`id="${NEWSLETTER_ANCHOR}"`);
}

export async function putNewsletterFormBack(): Promise<void> {
    if (!existsSync(FILE)) {
        return;
    }
    await using sql = new Bun.SQL(readSetting('PAYLOAD_DATABASE_URL'), {
        max: 1,
    });
    await sql`update "footer" set "newsletter_form" = false`;
    await sql`update "_footer_v" set "version_newsletter_form" = false where "latest"`;
    await rm(FILE);
}
