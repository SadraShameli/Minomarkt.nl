import { textsIn } from '@minomarkt/emails/texts/index';
import { LinkParameter } from '@minomarkt/shared/link-parameters';
import { localizedPath } from '@minomarkt/shared/locale-path';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { directionOf, Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { forgetMailTotal, inventEmail, said } from '../account/account-page.ts';
import { chooseAvailableTime } from '../checkout/checkout-page.ts';
import { handOver } from '../customers/invented.ts';
import { onSite } from '../findability/look.ts';
import { expect, test } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { chooseLanguage, isIn, openIn, putInCart } from './in-language.ts';

const LONGEST_MS = 240_000;
const LONGEST_PLACING_MS = 60_000;
const LINK = /<link>.*$/;

test.beforeEach(async ({ context }, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'Orders fill the times, and their words are the same everywhere.',
    );
    test.setTimeout(LONGEST_MS);
    await chooseBefore(context, NOTHING);
});

const Found = z.tuple([z.object({ id: z.string() })]);

async function findOrder(number: string): Promise<string> {
    const [{ id }] = Found.parse(
        await inDatabase(
            (sql) =>
                sql`
                    select order_id as id
                    from order_record
                    where visible_number = ${Number(number)}
                `,
        ),
    );
    return id;
}

for (const locale of [Locale.Turkish, Locale.Arabic, Locale.Ukrainian]) {
    test(`a cart in Dutch becomes an order in ${locale}`, async ({
        menu,
        messages,
        page,
        staffPage,
        store,
    }) => {
        const { checkout, common, order } = messagesIn(locale);
        const dish = await menu.dish();
        const nameIn =
            (await store.menu(locale)).dishes.find(({ id }) => id === dish.id)
                ?.name ?? dish.name;
        const email = inventEmail();
        await forgetMailTotal();

        await putInCart(page, Locale.Dutch, dish);
        await page.goto('/winkelmandje/');
        await chooseLanguage(page, Locale.Dutch, locale);
        await isIn(page, locale);
        await expect(
            page.locator('#cart-lines').getByText(nameIn).first(),
        ).toBeVisible();

        await openIn(page, locale, '/afrekenen/');
        const form = page.getByRole('form', { name: checkout.title });
        await form
            .getByRole('textbox', {
                exact: true,
                name: checkout.details.firstName,
            })
            .fill('Noor');
        await form
            .getByRole('textbox', { name: common.contact.phone })
            .fill('020 000 0042');
        await form.getByLabel(said(common.email)).first().fill(email);
        await chooseAvailableTime(
            form.getByRole('combobox', { name: checkout.pickup.time }),
        );
        await form
            .getByRole('radiogroup', { name: order.pay.choice })
            .getByRole('radio', { name: order.pay.ways.cash })
            .click();
        await form
            .getByRole('checkbox', {
                name: said(checkout.collect.replace(LINK, '').trim()),
            })
            .click();
        await form.locator('button[type=submit]').click();
        await page.waitForURL(
            new RegExp(
                String.raw`${localizedPath('/afrekenen/bestelling-ontvangen/', locale)}\d+/`,
            ),
            { timeout: LONGEST_PLACING_MS },
        );

        await isIn(page, locale);
        const main = page.getByRole('main');
        await expect(
            main.getByRole('heading', { level: 1, name: order.titles.placed }),
        ).toBeVisible();
        await expect(main.getByText(nameIn).first()).toBeVisible();
        await expectNothingSideways(page);
        const mail = await messages.waitFor({
            channel: MessageChannel.Email,
            kind: MessageKind.OrderConfirmed,
            receiver: email,
        });
        const number =
            page
                .url()
                .match(/\d+(?=\/)/g)
                ?.at(-1) ?? '';
        await handOver(staffPage, await findOrder(number));
        const orderPath = localizedPath(
            `/afrekenen/bestelling-ontvangen/${number}/`,
            locale,
        );
        const link = [...(mail.html ?? '').matchAll(/href="([^"]+)"/g)]
            .map((match) => new URL(match[1] ?? '', page.url()))
            .find((address) => address.pathname === orderPath);
        const code = link?.searchParams.get(LinkParameter.Key);
        if (!code) {
            throw new Error('The confirmation has no private order link.');
        }
        const search = `?${new URLSearchParams({ [LinkParameter.Key]: code })}`;
        const receipt = localizedPath(
            `/afrekenen/bestelling-ontvangen/${number}/bon/`,
            locale,
        );
        const file = await page.request.get(onSite(`${receipt}${search}`));
        expect(file.headers()['content-type']).toContain('application/pdf');
        const persian = localizedPath(
            `/afrekenen/bestelling-ontvangen/${number}/bon/`,
            Locale.Persian,
        );
        const translated = await page.request.get(
            onSite(`${persian}${search}`),
        );
        expect(translated.status()).toBe(200);
        const header = translated.headers()['content-disposition'] ?? '';
        expect(header).toContain(encodeURIComponent('رسید'));
        expect(header).toContain(encodeURIComponent(`سفارش-${number}`));

        const words = mail.text.replaceAll(/\s+/g, ' ');
        expect(words).toMatch(
            said(
                textsIn(locale).orders.confirmed.text.replace(
                    '{shop}',
                    SHOP_NAME,
                ),
            ),
        );
        expect(words).toContain(nameIn);
        expect(words).not.toContain('Bedankt voor je bestelling');
        expect(mail.html).toContain(`lang="${locale}"`);
        expect(mail.html).toContain(`dir="${directionOf(locale)}"`);
        expect(mail.html).toContain(
            localizedPath('/afrekenen/bestelling-ontvangen/', locale),
        );
    });
}
