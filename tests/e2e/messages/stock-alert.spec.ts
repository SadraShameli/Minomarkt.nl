import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import type { CatalogueMaker, OwnDish } from '../fixtures/catalogue-maker.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishPage, LONGEST_CACHE_MS, ONE_PROJECT } from '../menu/shop-data.ts';
import { readGroup, saveGroup } from '../settings/settings-page.ts';

const PAGE = '/voorraadmelding/';
const LONGEST_TEST_MS = 420_000;
const LINK = /\/voorraadmelding\/\?[^\s"')\]]+/;

const KINDS = [
    MessageKind.StockAlertConfirm,
    MessageKind.StockAlertConfirmed,
    MessageKind.StockAlertBack,
] as const;

const Kinds = z.record(z.string(), z.boolean());

async function setAvailable(
    make: CatalogueMaker,
    { id }: OwnDish,
    isOn: boolean,
): Promise<void> {
    await make.do('/admin/shop/availability', {
        id,
        seen: isOn ? 'off' : 'on',
        wanted: isOn ? 'on' : 'off',
    });
}

async function makeSoldOut(make: CatalogueMaker): Promise<OwnDish> {
    const dish = await make.dish();
    await setAvailable(make, dish, false);
    return dish;
}

async function withAlerts(
    owner: Page,
    isOn: boolean,
    work: () => Promise<void>,
): Promise<void> {
    const { content } = await readGroup(owner, SettingGroup.Messages);
    const before = Kinds.parse(content.kinds);
    const kinds = {
        ...before,
        ...Object.fromEntries(KINDS.map((kind) => [kind, isOn])),
    };
    const isOther = KINDS.some((kind) => before[kind] !== isOn);
    if (isOther) {
        await saveGroup(owner, SettingGroup.Messages, { kinds });
    }
    try {
        await work();
    } finally {
        if (isOther) {
            await saveGroup(owner, SettingGroup.Messages, { kinds: before });
        }
    }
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
    test.describe.configure({ mode: 'default' });

    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'All browsers share the settings and dishes of one shop',
        );
    });

    test('is nowhere while the function is off', async ({
        make,
        ownerPage,
        page,
    }) => {
        test.setTimeout(LONGEST_TEST_MS);
        const dish = await makeSoldOut(make);
        await withAlerts(ownerPage, false, async () => {
            await expect(async () => {
                const answer = await page.goto(`${PAGE}?code=verzonnen`);
                expect(answer?.status()).toBe(404);
                await page.goto(dishPage(dish));
                await expect(
                    page.getByRole('heading', { level: 1, name: dish.name }),
                ).toBeVisible({ timeout: 2000 });
                await expect(
                    page.getByRole('button', { name: 'Mail mij' }),
                ).toHaveCount(0, { timeout: 2000 });
            }).toPass({ timeout: LONGEST_CACHE_MS });
        });
    });

    test('is confirmed, told once and stopped', async ({
        make,
        messages,
        ownerPage,
        page,
    }) => {
        test.setTimeout(LONGEST_TEST_MS);
        const receiver = `melding-${crypto.randomUUID()}@example.test`;
        const dish = await makeSoldOut(make);
        await withAlerts(ownerPage, true, async () => {
            const ask = page.getByRole('button', { name: 'Mail mij' });
            await expect(async () => {
                await page.goto(dishPage(dish));
                await expect(ask).toBeVisible({ timeout: 2000 });
            }).toPass({ timeout: LONGEST_CACHE_MS });
            await page
                .getByLabel('Wil je een e-mail als dit gerecht er weer is?')
                .fill(receiver);
            await ask.click();
            await expect(page.getByText('Kijk in je e-mail.')).toBeVisible();

            await page.goto(
                await linkIn(messages, MessageKind.StockAlertConfirm, receiver),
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

            await setAvailable(make, dish, true);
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
        });
    });
});
