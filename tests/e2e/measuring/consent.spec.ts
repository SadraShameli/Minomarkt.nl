import { inventEmail } from '../account/account-page.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { hasMoved } from '../fixtures/ready.ts';
import { readSetting } from '../fixtures/settings.ts';
import { dishPage } from '../menu/shop-data.ts';
import { expect, Outside, SEARCH_LIST, test } from './measuring-test.ts';
import { MEASUREMENT_ID, VISITOR_NUMBER } from './pretend-scripts.ts';
import {
    addDish,
    cardOf,
    chooseBefore,
    chooseInNotice,
    cookieNames,
    EVERYTHING,
    followLink,
    type Kinds,
    knowsTheChoice,
    letTimePass,
    NOTHING,
    noticeOf,
    orderAndPayLater,
    press,
    searchInHeader,
    showOpener,
    YEAR_SECONDS,
} from './visit.ts';

const COOKIE_PAGE = '/cookiebeleid/';
const PRIVACY_PAGE = '/privacybeleid/';
const LONGEST_PATIENCE_MS = 4000;
const CHOICE_COOKIE = 'mino_cookies';
const DAY_SECONDS = 24 * 60 * 60;
const STATISTICS_COOKIES =
    /^(?:_ga|_cl(?:ck|sk)|_ALGOLIA|mino_(?:origin|analytics_flash|algolia_attribution))/;

const LOADED_AFTER: readonly {
    readonly choice: Kinds | null;
    readonly name: string;
    readonly runs: {
        readonly analytics: boolean;
        readonly clarity: boolean;
        readonly tagManager: boolean;
    };
}[] = [
    {
        choice: null,
        name: 'no choice',
        runs: { analytics: true, clarity: false, tagManager: true },
    },
    {
        choice: NOTHING,
        name: 'a refusal',
        runs: { analytics: false, clarity: false, tagManager: false },
    },
    {
        choice: { marketing: false, statistics: true },
        name: 'a yes to statistics',
        runs: { analytics: true, clarity: true, tagManager: true },
    },
    {
        choice: { marketing: true, statistics: false },
        name: 'a yes to marketing only',
        runs: { analytics: false, clarity: false, tagManager: true },
    },
    {
        choice: EVERYTHING,
        name: 'a yes to all',
        runs: { analytics: true, clarity: true, tagManager: true },
    },
];

test.describe('the notice', () => {
    test('1.1 refusing and accepting are equal', async ({ page }) => {
        await page.goto('/contact/');
        const card = cardOf(page);
        await expect(
            card.getByRole('heading', { name: 'Wij gebruiken cookies' }),
        ).toBeVisible();
        const looks = await Promise.all(
            ['Weiger', 'Accepteren'].map((name) =>
                card.getByRole('button', { name }).evaluate((button) => {
                    const { backgroundColor, color, fontSize } =
                        getComputedStyle(button);
                    const { height, top, width } =
                        button.getBoundingClientRect();
                    return {
                        backgroundColor,
                        color,
                        fontSize,
                        height: Math.round(height),
                        top: Math.round(top),
                        width: Math.round(width),
                    };
                }),
            ),
        );
        expect(looks[0]).toEqual(looks[1]);
        await expect(
            card.getByRole('button', { name: 'Kies per soort' }),
        ).toBeVisible();
        await expect(
            card.getByRole('link', { name: 'Cookiebeleid' }),
        ).toHaveAttribute('href', COOKIE_PAGE);
    });

    test('1.2 and 1.3 on is chosen beforehand, and nothing is kept before the end', async ({
        context,
        page,
    }) => {
        await page.goto('/contact/');
        const card = cardOf(page);
        await press(card, 'Kies per soort');
        await expect(card).toContainText('Functioneel');
        await expect(card).toContainText('Altijd aan');
        await expect(card).toContainText('1 van 3');
        await press(card, 'Verder');
        for (const { step, title } of [
            { step: '2 van 3', title: 'Statistieken' },
            { step: '3 van 3', title: 'Marketing' },
        ]) {
            await expect(card).toContainText(step);
            await expect(
                card.getByRole('heading', { name: title }),
            ).toBeFocused();
            for (const [name, isPressed] of [
                ['Aan', 'true'],
                ['Uit', 'false'],
            ] as const) {
                await expect(
                    card.getByRole('button', { exact: true, name }),
                ).toHaveAttribute('aria-pressed', isPressed);
            }
            expect(await cookieNames(context)).not.toContain(CHOICE_COOKIE);
            await press(card, 'Uit');
        }
        await expect(noticeOf(page)).toHaveCount(0);
        expect(await cookieNames(context)).toContain(CHOICE_COOKIE);
    });

    test('1.4 a saved choice is told and kept for a year', async ({
        context,
        page,
    }) => {
        await page.goto('/contact/');
        await chooseInNotice(page, { marketing: false, statistics: true });
        await expect(
            page.getByRole('status').filter({
                hasText:
                    'Je keuze is bewaard. Statistieken aan, marketing uit.',
            }),
        ).toHaveCount(1);
        const saved = (await context.cookies()).find(
            ({ name }) => name === CHOICE_COOKIE,
        );
        const seconds = (saved?.expires ?? 0) - Date.now() / 1000;
        expect(Math.abs(seconds - YEAR_SECONDS)).toBeLessThan(DAY_SECONDS);
        await page.reload();
        await knowsTheChoice(page);
    });

    test('1.5 the notice covers no button to order', async ({ menu, page }) => {
        await page.clock.install();
        await page.goto(dishPage(await menu.dish()));
        await expect(noticeOf(page)).toBeAttached();
        await page.clock.runFor(LONGEST_PATIENCE_MS);
        await hasMoved(page);
        const button = page
            .getByRole('main')
            .getByRole('button', { name: /^Bestellen/ })
            .first();
        const order = await button.boundingBox();
        const notice = noticeOf(page);
        const isShown = await notice.evaluate((element) =>
            element.checkVisibility({ visibilityProperty: true }),
        );
        const box = isShown ? await notice.boundingBox() : null;
        const isCovered =
            order !== null &&
            box !== null &&
            box.x < order.x + order.width &&
            order.x < box.x + box.width &&
            box.y < order.y + order.height &&
            order.y < box.y + box.height;
        expect(isCovered).toBe(false);
    });

    test('1.6 the cookie button opens the notice with the choice', async ({
        context,
        page,
    }) => {
        await chooseBefore(context, { marketing: false, statistics: true });
        await page.goto(PRIVACY_PAGE);
        const opener = await showOpener(page);
        await opener.press('Enter');
        const card = cardOf(page);
        await expect(card).toContainText('Je keuze');
        await expect(opener).toBeVisible();
        await expect(card).toContainText(
            'Statistieken staan aan, marketing staat uit.',
        );
        const before = await context.cookies();
        await press(card, 'Sluiten');
        await expect(noticeOf(page)).toHaveCount(0);
        await expect(opener).toBeFocused();
        const valueOf = (cookies: typeof before) =>
            cookies.find(({ name }) => name === CHOICE_COOKIE)?.value;
        expect(valueOf(await context.cookies())).toBe(valueOf(before));
    });

    test('1.7 a choice of the shop before counts', async ({
        context,
        page,
        services,
    }) => {
        await page.clock.install();
        await chooseBefore(context, NOTHING);
        await page.goto('/contact/');
        await knowsTheChoice(page);
        await letTimePass(page, services);
        expect(services.countOf(Outside.TagManager)).toBe(0);
    });

    test('1.8 another open tab follows the choice', async ({
        context,
        page,
        services,
    }) => {
        await page.clock.install();
        await page.goto('/contact/');
        const other = await context.newPage();
        await other.goto('/over-ons/');
        await expect(noticeOf(other)).toBeVisible();
        await expect.poll(() => services.detailsOf('page_view').length).toBe(2);
        await press(cardOf(page), 'Weiger');
        await expect(noticeOf(page)).toHaveCount(0);
        await other.evaluate(() =>
            document.dispatchEvent(
                new Event('visibilitychange', { bubbles: true }),
            ),
        );
        await expect(noticeOf(other)).toHaveCount(0);
        await letTimePass(other, services);
        services.forget();
        await followLink(other);
        await letTimePass(other, services);
        expect(services.hits).toEqual([]);
    });
});

test.describe('what is loaded', () => {
    for (const { choice, name, runs } of LOADED_AFTER) {
        test(`after ${name}`, async ({ context, page, services }) => {
            await page.clock.install();
            if (choice !== null) {
                await chooseBefore(context, choice);
            }
            await page.goto('/over-ons/');
            await (choice === null
                ? expect(noticeOf(page)).toBeVisible()
                : knowsTheChoice(page));
            const running = () => ({
                analytics: services.hits.length > 0,
                clarity: services.recordings > 0,
                tagManager: services.countOf(Outside.TagManager) > 0,
            });
            await expect.poll(running).toEqual(runs);
            await letTimePass(page, services);
            expect(running()).toEqual(runs);
            expect(services.countOf(Outside.Clarity)).toBe(
                runs.clarity ? 1 : 0,
            );
            expect(
                await page.evaluate(
                    (key) => Reflect.get(window, key) === true,
                    `ga-disable-${MEASUREMENT_ID}`,
                ),
            ).toBe(choice?.statistics === false);
            const names = await cookieNames(context);
            expect(
                names.some((cookie) => STATISTICS_COOKIES.test(cookie)),
            ).toBe(runs.analytics);
            await expectAccessible(page);
        });
    }

    test('2.1 and 2.2 a refusal stops everything, and ordering works', async ({
        context,
        menu,
        page,
        services,
    }) => {
        await page.clock.install();
        await page.goto(PRIVACY_PAGE);
        await press(cardOf(page), 'Accepteren');
        await expect.poll(() => services.recordings).toBeGreaterThan(1);
        await (await showOpener(page)).press('Enter');
        const told = page.waitForRequest('**/api/measuring/refusal');
        await press(cardOf(page), 'Weiger');
        expect((await told).postDataJSON()).toEqual({
            clientId: VISITOR_NUMBER,
        });
        services.forget();
        await letTimePass(page, services);
        expect(services.hits).toEqual([]);
        expect(services.recordings).toBe(0);
        const names = await cookieNames(context);
        expect(names.filter((name) => STATISTICS_COOKIES.test(name))).toEqual(
            [],
        );
        await addDish(page, await menu.dish());
        expect(services.hits).toEqual([]);
        expect(services.asked).toEqual([]);
        expect(await cookieNames(context)).toContain('mino_cart_size');
    });

    test('2.3 a yes after a refusal starts with one page view', async ({
        page,
        services,
    }) => {
        await page.clock.install();
        await page.goto('/over-ons/');
        await expect.poll(() => services.hits.length).toBeGreaterThan(0);
        await press(cardOf(page), 'Weiger');
        await expect(noticeOf(page)).toHaveCount(0);
        await letTimePass(page, services);
        services.forget();
        await page
            .getByRole('contentinfo')
            .locator(`a[href="${PRIVACY_PAGE}"]`)
            .first()
            .press('Enter');
        await expect(page).toHaveURL(PRIVACY_PAGE);
        await letTimePass(page, services);
        expect(services.hits).toEqual([]);
        const opener = await showOpener(page);
        await expect(async () => {
            await opener.press('Enter');
            await expect(cardOf(page)).toBeVisible({ timeout: 2000 });
        }).toPass();
        await press(cardOf(page), 'Accepteren');
        await expect
            .poll(() => services.detailsOf('page_view'))
            .toHaveLength(1);
        await letTimePass(page, services);
        expect(services.detailsOf('page_view')).toHaveLength(1);
        expect(
            services.hits.every(({ page: at }) => at.endsWith(PRIVACY_PAGE)),
        ).toBe(true);
        await expect.poll(() => services.recordings).toBeGreaterThan(0);
    });

    test('Algolia hears of clicks only after a yes', async ({
        context,
        isMobile,
        page,
        services,
    }) => {
        test.skip(isMobile, 'The header of a phone has the same field');
        const contentOf = (service: Outside): string =>
            services.asked
                .filter((asked) => asked.service === service)
                .map(({ content }) => content)
                .join('\n');
        await page.goto('/over-ons/');
        await searchInHeader(page, 'burger');
        const result = page.getByRole('option', { name: services.found.name });
        await expect(result).toBeVisible();
        expect(contentOf(Outside.Algolia)).toContain('"analytics":false');
        expect(contentOf(Outside.Algolia)).not.toContain('userToken');
        expect(services.countOf(Outside.AlgoliaClicks)).toBe(0);
        expect(await cookieNames(context)).not.toContain('_ALGOLIA');

        await chooseBefore(context, EVERYTHING);
        services.forget();
        await page.goto('/over-ons/');
        await searchInHeader(page, 'burger');
        await expect(result).toBeVisible();
        expect(contentOf(Outside.Algolia)).toContain('"analytics":true');
        await expect
            .poll(() => services.countOf(Outside.AlgoliaClicks))
            .toBeGreaterThan(0);
        await result.click();
        await expect(page).toHaveURL(new RegExp(`${services.found.url}$`));
        const clicks = (await context.cookies()).find(
            ({ name }) => name === 'mino_search_clicks',
        );
        expect(JSON.parse(decodeURIComponent(clicks?.value ?? 'null'))).toEqual(
            [[services.found.id, 'a'.repeat(32), SEARCH_LIST]],
        );
    });

    test('a private address is never told', async ({
        context,
        page,
        services,
    }) => {
        await page.clock.install();
        await chooseBefore(context, EVERYTHING);
        for (const address of [
            '/producten/?code=verzonnen',
            '/account/link/',
        ]) {
            const answer = await page.goto(address);
            expect(answer?.headers()['referrer-policy'], address).toBe(
                'strict-origin',
            );
            await knowsTheChoice(page);
            await letTimePass(page, services);
            expect(services.asked, address).toEqual([]);
            expect(services.hits, address).toEqual([]);
            await page.evaluate((next) => {
                window.location.assign(next);
            }, '/over-ons/');
            await expect.poll(() => services.hits.length).toBeGreaterThan(0);
            const { origin } = new URL(readSetting('SITE_ADDRESS'));
            expect(services.hits[0]?.referrer).toBe(`${origin}/`);
            services.forget();
        }
    });

    test('the shop works when all scripts of others are blocked', async ({
        context,
        menu,
        page,
        services,
    }) => {
        services.isDown = true;
        await chooseBefore(context, EVERYTHING);
        await addDish(page, await menu.dish());
        expect(services.countOf(Outside.TagManager)).toBeGreaterThan(0);
        expect(services.hits).toEqual([]);
    });

    test('without cookies a refusal holds for the page', async ({
        page,
        services,
    }) => {
        await page.addInitScript(() => {
            Object.defineProperty(document, 'cookie', {
                get: () => '',
                set: () => undefined,
            });
        });
        await page.clock.install();
        await page.goto('/over-ons/');
        await press(cardOf(page), 'Accepteren');
        await letTimePass(page, services);
        expect(services.recordings).toBe(0);
        await page.reload();
        await press(cardOf(page), 'Weiger');
        await expect(noticeOf(page)).toHaveCount(0);
        await letTimePass(page, services);
        services.forget();
        await letTimePass(page, services);
        expect(services.hits).toEqual([]);
        await page.reload();
        await expect(noticeOf(page)).toBeVisible();
    });
});

test.describe('the cookie page', () => {
    test('3.1 both kinds are asked and saved together', async ({
        context,
        page,
    }) => {
        await page.goto(COOKIE_PAGE);
        const switches = page.locator('[data-consent-switches]');
        await expect(switches.getByRole('switch')).toHaveCount(0);
        const answers = switches.getByRole('button', { name: /^(?:Aan|Uit)$/ });
        await expect(answers).toHaveCount(4);
        for (const answer of await answers.all()) {
            await expect(answer).toHaveAttribute(
                'aria-pressed',
                String((await answer.innerText()) === 'Aan'),
            );
        }
        expect(await cookieNames(context)).not.toContain(CHOICE_COOKIE);
        const statistics = switches.getByRole('group', {
            name: 'Statistieken',
        });
        const marketing = switches.getByRole('group', { name: 'Marketing' });
        await press(statistics, 'Aan');
        await press(marketing, 'Uit');
        await press(switches, 'Keuze bewaren');
        await expect(
            switches.getByRole('switch', { name: 'Statistieken' }),
        ).toBeChecked();
        await expect(
            switches.getByRole('switch', { name: 'Marketing' }),
        ).not.toBeChecked();
    });

    test('3.2 a switch counts at once', async ({ context, page, services }) => {
        await page.clock.install();
        await chooseBefore(context, EVERYTHING);
        await page.goto(COOKIE_PAGE);
        await expect.poll(() => services.hits.length).toBeGreaterThan(0);
        await page.getByRole('switch', { name: 'Statistieken' }).press('Space');
        await expect(page.getByText('Opgeslagen').first()).toBeVisible();
        await services.hearAll(page);
        services.forget();
        await letTimePass(page, services);
        expect(services.hits).toEqual([]);
        expect(services.recordings).toBe(0);
    });

    test('3.3 each service tells its use, sharing and cookies', async ({
        page,
    }) => {
        await page.goto(COOKIE_PAGE);
        const services = page.locator('[data-fold]');
        await expect(services.first()).toBeVisible();
        for (const service of await services.all()) {
            await service.getByRole('button').first().press('Enter');
            for (const title of ['Gebruik', 'Delen van gegevens', 'Cookies']) {
                await expect(
                    service.getByRole('heading', { exact: true, name: title }),
                ).toBeVisible();
            }
            const text = (await service.textContent()) ?? '';
            expect(text).not.toMatch(/\b(?:u|uw)\b/i);
        }
    });
});

test.describe('Google customer reviews', () => {
    test('7.1 are asked once after an order', async ({
        context,
        menu,
        page,
        services,
    }) => {
        test.slow();
        const email = inventEmail();
        await page.clock.install();
        await chooseBefore(context, { marketing: true, statistics: false });
        await orderAndPayLater(page, await menu.dish(), email);
        const questions = () =>
            services.asked.filter(
                ({ address, service }) =>
                    service === Outside.Reviews && address.search !== '',
            );
        await expect.poll(() => questions().length).toBe(1);
        expect(
            Object.fromEntries(questions()[0]?.address.searchParams ?? []),
        ).toEqual({
            delivery_country: 'NL',
            email,
            estimated_delivery_date:
                expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            merchant_id: '123',
            order_id: expect.stringMatching(/\d/),
        });
        expect(new URL(page.url()).search).toBe('');
        const askedAgain = page.waitForResponse(
            (response) =>
                response.request().headers()['next-action'] !== undefined,
        );
        await page.reload();
        await (await askedAgain).finished();
        await knowsTheChoice(page);
        await letTimePass(page, services);
        expect(questions()).toHaveLength(1);
    });

    test('7.2 stay away without a yes to marketing', async ({
        context,
        menu,
        page,
        services,
    }) => {
        test.slow();
        await page.clock.install();
        await chooseBefore(context, { marketing: false, statistics: true });
        await orderAndPayLater(page, await menu.dish(), inventEmail());
        await letTimePass(page, services);
        services.forget();
        await page.reload();
        await knowsTheChoice(page);
        await letTimePass(page, services);
        expect(services.asked).toEqual([]);
        expect(services.hits).toEqual([]);
    });
});

test('5.7 a shop that is not live loads nothing', async ({
    context,
    menu,
    page,
}) => {
    await chooseBefore(context, EVERYTHING);
    await addDish(page, await menu.dish());
    await knowsTheChoice(page);
    await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(
        0,
    );
    expect(await cookieNames(context)).not.toContain('_ga');
});
