import type { Locator, Page } from '@playwright/test';

import { ownName, test as contentTest } from '../content/content-test.ts';
import { openReady } from '../fixtures/ready.ts';
import { siteAddress } from '../pages/content.ts';
import { expect, MAP_PAGE, Outside, test } from './measuring-test.ts';
import {
    chooseBefore,
    cookieNames,
    knowsTheChoice,
    letTimePass,
    NOTHING,
    YEAR_SECONDS,
} from './visit.ts';

const LONGEST_LOAD_MS = 15_000;
const DAY_SECONDS = 24 * 60 * 60;
const MAP_COOKIE = 'mino_show_map';

function mapOf(page: Page): Locator {
    return page
        .getByRole('main')
        .locator('div')
        .filter({ has: page.locator('[data-map-route]') })
        .last();
}

function buttonOf(page: Page): Locator {
    return mapOf(page).getByRole('button', { name: 'Kaart tonen' });
}

async function openShopPage(page: Page): Promise<void> {
    await openReady(page, MAP_PAGE);
    await expect(async () => {
        await mapOf(page).scrollIntoViewIfNeeded();
    }).toPass();
}

function optionsOf(page: Page) {
    return page.evaluate(() => {
        const map = Reflect.get(window, 'pretendMap') as
            { readonly options: Readonly<Record<string, unknown>> } | undefined;
        return map === undefined
            ? null
            : {
                  disableDefaultUI: map.options.disableDefaultUI,
                  hasMapId: 'mapId' in map.options,
                  styles: JSON.stringify(map.options.styles ?? []),
              };
    });
}

test('4.1 without a yes a drawing stands there, and Google gets nothing', async ({
    context,
    page,
    services,
}) => {
    await page.clock.install();
    await chooseBefore(context, NOTHING);
    await openShopPage(page);
    await expect(mapOf(page).locator('[data-map-pin]')).toBeVisible();
    await expect(buttonOf(page)).toBeVisible();
    await expect(
        mapOf(page).getByRole('link', { name: 'Routebeschrijving' }),
    ).toHaveAttribute('href', /^https:\/\/google\.com\/maps\/dir\//);
    await knowsTheChoice(page);
    await letTimePass(page, services);
    expect(services.asked).toEqual([]);
});

test('4.2 the button allows the map alone, for a year', async ({
    context,
    page,
    services,
}) => {
    await chooseBefore(context, NOTHING);
    await openShopPage(page);
    await buttonOf(page).press('Enter');
    await expect(buttonOf(page)).toHaveCount(0);
    await expect(mapOf(page).locator('[data-map-pin]')).toBeVisible();
    expect(services.countOf(Outside.Maps)).toBe(1);
    expect(services.countOf(Outside.TagManager)).toBe(0);
    const allowed = (await context.cookies()).find(
        ({ name }) => name === MAP_COOKIE,
    );
    const seconds = (allowed?.expires ?? 0) - Date.now() / 1000;
    expect(Math.abs(seconds - YEAR_SECONDS)).toBeLessThan(DAY_SECONDS);

    services.forget();
    await openShopPage(page);
    await expect.poll(() => services.countOf(Outside.Maps)).toBe(1);
    await page.goto('/cookiebeleid/');
    await expect(
        page.getByRole('switch', { name: 'Marketing' }),
    ).not.toBeChecked();
});

test('4.3 after a yes to marketing the map comes by itself', async ({
    context,
    page,
    services,
}) => {
    await chooseBefore(context, { marketing: true, statistics: false });
    await openShopPage(page);
    await expect(buttonOf(page)).toHaveCount(0);
    await expect(mapOf(page).locator('[data-map-pin]')).toBeVisible();
    expect(services.countOf(Outside.Maps)).toBe(1);
    const options = await optionsOf(page);
    expect(options?.disableDefaultUI).toBe(true);
    expect(options?.hasMapId).toBe(false);
    expect(options?.styles).toContain('color');
    expect(await cookieNames(context)).not.toContain(MAP_COOKIE);
});

test('4.4 a silent Google gives the drawing back, and the button works again', async ({
    context,
    page,
    services,
}) => {
    test.setTimeout(6 * LONGEST_LOAD_MS);
    services.silenceMap();
    await chooseBefore(context, NOTHING);
    await openShopPage(page);
    await buttonOf(page).press('Enter');
    await expect(buttonOf(page)).toHaveAttribute('aria-busy', 'true');
    await expect(
        page.getByText('Dit onderdeel kon niet worden geladen.').first(),
    ).toBeVisible({ timeout: 2 * LONGEST_LOAD_MS });
    await expect(buttonOf(page)).toHaveAttribute('aria-busy', 'false');
    await services.answerMap();
    await buttonOf(page).press('Enter');
    await expect(buttonOf(page)).toHaveCount(0);
    await expect(mapOf(page).locator('[data-map-pin]')).toBeVisible();
});

contentTest(
    '4.5 a map block shows its title and the route',
    async ({ content, newVisitor }) => {
        const title = ownName('Kom langs');
        const { address } = await content.make('pages', {
            _status: 'published',
            blocks: [{ blockType: 'google-map', title }],
            title: ownName('Kaart'),
        });
        const visitor = await newVisitor();
        await visitor.goto(siteAddress(`/${String(address)}/`));
        const main = visitor.getByRole('main');
        await expect(main.getByRole('heading', { name: title })).toBeVisible();
        await expect(main.locator('[data-map-route]')).toBeVisible();
    },
);
