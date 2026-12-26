import { randomUUID } from 'node:crypto';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import type { KeptMessages } from '../fixtures/messages.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    dishOf,
    dishPage,
    LONGEST_CACHE_MS,
    ONE_PROJECT,
    shopIdOf,
} from '../menu/shop-data.ts';

const DISH = 'bak-groentedek';
const PAGE = '/voorraadmelding/';
const LINK = /\/voorraadmelding\/\?[^\s"')\]]+/;

const KINDS = [
    MessageKind.StockAlertConfirm,
    MessageKind.StockAlertConfirmed,
    MessageKind.StockAlertBack,
] as const;

const Messages = z.object({
    content: z.object({ kinds: z.record(z.string(), z.boolean()) }),
    version: z.string().nullable(),
});

function dashboard(path: string): string {
    return new URL(path, readSetting('DASHBOARD_ADDRESS')).href;
}

async function switchAlerts(owner: Page, isOn: boolean): Promise<void> {
    const address = dashboard('/admin/shop/settings/messages');
    const present = await owner.request.get(address);
    const { content, version } = Messages.parse(await present.json());
    const changed = Object.fromEntries(KINDS.map((kind) => [kind, isOn]));
    const saved = await owner.request.post(address, {
        data: {
            content: { kinds: { ...content.kinds, ...changed } },
            version,
        },
    });
    expect(saved.ok()).toBe(true);
}

async function setDish(owner: Page, wanted: 'off' | 'on'): Promise<void> {
    const saved = await owner.request.post(
        dashboard('/admin/shop/availability'),
        {
            data: {
                id: await shopIdOf(owner, dishOf(DISH)),
                seen: wanted === 'on' ? 'off' : 'on',
                wanted,
            },
        },
    );
    expect(saved.ok()).toBe(true);
}

async function linkIn(
    messages: KeptMessages,
    kind: MessageKind,
    receiver: string,
): Promise<string> {
    const { text } = await messages.waitFor({
        channel: MessageChannel.Email,
        kind,
        receiver,
    });
    const link = LINK.exec(text)?.[0];
    if (link === undefined) {
        throw new Error(`${kind} has no link to its page.`);
    }
    return link;
}

test.describe('a stock alert', () => {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'All browsers share the settings and dishes of one shop',
        );
    });

    test('is nowhere while the function is off', async ({ page }) => {
        const answer = await page.goto(`${PAGE}?code=verzonnen`);
        expect(answer?.status()).toBe(404);
        await page.goto(dishPage(DISH));
        await expect(
            page.getByRole('button', { name: 'Mail mij' }),
        ).toHaveCount(0);
    });

    test('is confirmed, told once and stopped', async ({
        messages,
        ownerPage,
        page,
    }) => {
        test.setTimeout(420_000);
        const receiver = `melding-${randomUUID()}@example.test`;
        let isDishOn = false;
        await switchAlerts(ownerPage, true);
        try {
            const ask = page.getByRole('button', { name: 'Mail mij' });
            await expect(async () => {
                await page.goto(dishPage(DISH));
                await expect(ask).toBeVisible({ timeout: 2000 });
            }).toPass({ timeout: LONGEST_CACHE_MS });
            await page
                .getByLabel('Wil je een e-mail als dit gerecht er weer is?')
                .fill(receiver);
            await ask.click();
            await expect(page.getByText('Kijk in je e-mail.')).toBeVisible();

            await page.goto(
                await linkIn(
                    messages,
                    MessageKind.StockAlertConfirm,
                    receiver,
                ),
            );
            await page.getByRole('button', { name: 'Bevestigen' }).click();
            await expect(
                page.getByRole('heading', { level: 1, name: /staat aan/ }),
            ).toBeVisible();
            await messages.waitFor({
                channel: MessageChannel.Email,
                kind: MessageKind.StockAlertConfirmed,
                receiver,
            });

            await setDish(ownerPage, 'on');
            isDishOn = true;
            const stop = await linkIn(
                messages,
                MessageKind.StockAlertBack,
                receiver,
            );
            await page.goto(stop);
            await page
                .getByRole('button', { exact: true, name: 'Afmelden' })
                .click();
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Je bent afgemeld',
                }),
            ).toBeVisible();
            expect(
                await messages.find({
                    channel: MessageChannel.Email,
                    kind: MessageKind.StockAlertBack,
                    receiver,
                }),
            ).toHaveLength(1);
        } finally {
            if (isDishOn) {
                await setDish(ownerPage, 'off');
            }
            await switchAlerts(ownerPage, false);
        }
    });
});
