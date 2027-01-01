import { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { expectAccessible, walkWithTab } from '../fixtures/accessibility.ts';
import { loadLateFields } from '../fixtures/ready.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { openIn, putInCart } from '../languages/in-language.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import {
    addEarlierOrders,
    expect,
    orderPage,
    test,
} from './customer-orders.ts';

const LONGEST_MS = 600_000;
const LANGUAGES = [
    { locale: Locale.Dutch },
    { locale: Locale.Arabic, onPhone: true },
    { locale: Locale.Persian, onPhone: false },
] as const;
const PAGES = [
    '/account/',
    '/account/adres/',
    '/account/adres/?nieuw=1',
    '/account/bestellingen/',
    '/account/bewerken/',
    '/account/loyaliteit/',
    '/account/verlanglijst/',
    '/account/voorkeuren/',
    '/winkelmandje/',
    '/afrekenen/',
] as const;

const WITH_CHOICES = [
    '/account/adres/?nieuw=1',
    '/account/voorkeuren/',
    '/afrekenen/',
] as const;
const CHOICE = ':is([role=checkbox], [role=radio], [role=switch])';

test.use({ contextOptions: { reducedMotion: 'reduce' }, trace: 'off' });

for (const { locale, ...only } of LANGUAGES) {
    test(`every page of a customer is for everybody in ${locale}`, async ({
        account,
        context,
        isMobile,
        menu,
        orders,
        page,
    }) => {
        test.skip(
            'onPhone' in only && only.onPhone !== isMobile,
            'Arabic and Persian share one direction: each has one screen.',
        );
        test.setTimeout(LONGEST_MS);
        await chooseBefore(context, NOTHING);
        const email = await account.makeAccount(MessageKind.SignInLinkNew);
        const order = await orders.place(email);
        await addEarlierOrders(page);
        await putInCart(page, locale, await menu.dish());
        for (const address of [...PAGES, orderPage(order)]) {
            await test.step(address, async () => {
                await openIn(page, locale, address);
                await expectNothingSideways(page);
                await expectAccessible(page);
                await loadLateFields(page);
                await walkWithTab(page);
            });
        }
    });
}

test('every choice has its name before the page works', async ({
    account,
    browser,
    menu,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await putInCart(page, Locale.Dutch, await menu.dish());
    const early = await browser.newContext({
        javaScriptEnabled: false,
        storageState: await page.context().storageState(),
    });
    const sent = await early.newPage();
    for (const address of WITH_CHOICES) {
        await sent.goto(address);
        const choices = sent.getByRole('main').locator(CHOICE);
        await expect(choices).not.toHaveCount(0);
        for (const choice of await choices.all()) {
            await expect(choice).toHaveAccessibleName(/\p{L}/u);
        }
    }
    await early.close();
});
