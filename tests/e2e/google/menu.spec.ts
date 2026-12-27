import {
    categories,
    type CategoryKey,
} from '@minomarkt/infra/start-data/data/dishes';
import { MenuFault } from '@minomarkt/medusa/src/workflows/google/menu-fault';
import {
    type MenuRun,
    MenuRunState,
    menuRunText,
} from '@minomarkt/medusa/src/workflows/google/menu-run';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard } from '../access/own-staff.ts';
import { dishOf } from '../menu/shop-data.ts';
import { ContentAdmin } from '../pages/content.ts';
import { ON_SITE_WITHIN_MS } from '../settings/settings-page.ts';
import {
    type DishKey,
    expect,
    GOOGLE_PAGE,
    type GoogleShop,
    type SentItem,
    type SentMenu,
    test,
} from './google-shop.ts';

const PAGE_LINKS = '/globals/page-links';
const CATEGORY = '[data-menu-category]';

const ON_THE_MENU = [
    'pizzas',
    'rollen',
    'dranken',
    'aardappels',
    'gevouwen',
    'plaatbroden',
    'bakken',
    'schalen',
    'burgers',
    'salades',
    'toetjes',
] as const satisfies readonly CategoryKey[];

function categoryNames(): string[] {
    return ON_THE_MENU.map(
        (key) => categories.find((one) => one.key === key)?.name ?? key,
    );
}

function sectionNames({ sections }: SentMenu): string[] {
    return sections.map(({ labels: [{ displayName }] }) => displayName);
}

function itemsNamed({ sections }: SentMenu, name: string): SentItem[] {
    return sections
        .flatMap(({ items }) => items)
        .filter(({ labels: [{ displayName }] }) =>
            displayName.startsWith(name),
        );
}

function itemOf(menu: SentMenu, key: DishKey): SentItem {
    const { name } = dishOf(key);
    const [item, another] = itemsNamed(menu, name);
    if (item === undefined || another !== undefined) {
        throw new Error(`${name} does not stand on the menu once.`);
    }
    return item;
}

function faultText(fault: MenuFault, dish: string | null = null): string {
    return menuRunText({
        failure: { dish: dish === null ? null : { id: '', name: dish }, fault },
        state: MenuRunState.Failed,
    } satisfies MenuRun);
}

async function makeReady(google: GoogleShop): Promise<void> {
    await google.fillIn();
    await google.connect();
}

const StoredLinks = z.object({ menu: z.unknown().optional() });

async function takeMenuPageAway(ownerPage: Page): Promise<() => Promise<void>> {
    const content = new ContentAdmin(ownerPage);
    await content.signIn();
    const save = async (menu: unknown): Promise<void> => {
        const saved = await content.ask('POST', PAGE_LINKS, { menu });
        expect(saved.ok(), await saved.text()).toBe(true);
    };
    const present = await content.ask('GET', `${PAGE_LINKS}?depth=0`);
    const { menu: before } = StoredLinks.parse(await present.json());
    const { id } = await content.find('pages', 'address', 'over-ons');
    await save(id);
    return () => save(before ?? null);
}

test.describe('the menu on Google', () => {
    test('scenario 2.1: is the menu of the site', async ({
        google,
        page: site,
    }) => {
        await makeReady(google);
        const { menu } = await google.runJob();
        expect(menu.state).toBe(MenuRunState.Sent);
        const sent = await google.sentMenu();
        expect(sent.sourceUrl).toMatch(/\/menu\/$/);
        expect(sectionNames(sent)).toEqual(categoryNames());
        await site.goto('/menu/');
        await expect(
            site.locator(CATEGORY).getByRole('heading', { level: 2 }),
        ).toHaveText(categoryNames());

        const spicy = dishOf('plaatbrood-molenwiek');
        expect(itemOf(sent, spicy.key)).toMatchObject({
            attributes: {
                dietaryRestriction: [],
                price: { nanos: 630_000_000, units: '4' },
                spiciness: 'MEDIUM',
            },
            labels: [{ description: spicy.shortText, displayName: spicy.name }],
        });
        const { attributes } = itemOf(sent, 'limonade-vlierwolk');
        expect(attributes.dietaryRestriction.toSorted()).toEqual([
            'VEGAN',
            'VEGETARIAN',
        ]);
        expect(attributes.spiciness).toBeUndefined();
    });

    test('scenario 2.2: shows one dish with its choices, cheapest first', async ({
        google,
    }) => {
        await makeReady(google);
        await google.runJob();
        const item = itemOf(await google.sentMenu(), 'pizza-kompas');
        expect(
            [item, ...item.options].map(
                ({ attributes: { price }, labels: [{ displayName }] }) => [
                    displayName,
                    price.units,
                    price.nanos,
                ],
            ),
        ).toEqual([
            ['Pizza Kompas (Dun)', '12', 830_000_000],
            ['Pizza Kompas (Dik)', '13', 430_000_000],
            ['Pizza Kompas (Rand met extra kaas)', '15', 180_000_000],
        ]);
    });

    test('scenario 2.3: leaves out what is not for sale today', async ({
        google,
    }) => {
        await makeReady(google);
        await google.changeDish('burger-tractor', {
            details: { hidden: true },
        });
        await google.changeDish('burger-moestuin', { status: 'draft' });
        await google.runJob();
        const sent = await google.sentMenu();
        for (const key of [
            'feestschaal-lantaarn',
            'gemiste-feestschaal',
            'ontwerp-stoofpot',
            'verborgen-proefje',
            'burger-tractor',
            'burger-moestuin',
        ] as const) {
            expect(itemsNamed(sent, dishOf(key).name), key).toEqual([]);
        }
        expect(itemsNamed(sent, dishOf('bak-groentedek').name)).toHaveLength(1);
    });

    for (const [name, menus, fault] of [
        [
            'from another address',
            [{ sourceUrl: 'https://elders.example.test/kaart/' }],
            MenuFault.OtherAddress,
        ],
        [
            'next to a second one',
            [{ sourceUrl: 'https://een.example.test/' }, {}],
            MenuFault.SeveralMenus,
        ],
    ] as const) {
        test(`scenario 2.4: does not write over a menu ${name}`, async ({
            google,
        }) => {
            await makeReady(google);
            const before = await google.keepMenus(menus);
            const { menu } = await google.runJob();
            expect(menu).toMatchObject({
                failure: { fault },
                state: MenuRunState.Failed,
            });
            expect(faultText(fault)).toContain('met de hand');
            expect(await google.keptMenus()).toBe(before);
            expect(await google.countAlerts(AlertKind.GoogleFailed)).toBe(1);
        });
    }

    test('scenario 2.5: stays as it is without a menu page', async ({
        google,
        ownerPage,
    }) => {
        await makeReady(google);
        await google.runJob();
        const before = await google.keptMenus();
        expect(before).not.toBeNull();
        const putPageBack = await takeMenuPageAway(ownerPage);
        try {
            await expect
                .poll(async () => (await google.preview()).text, {
                    timeout: ON_SITE_WITHIN_MS,
                })
                .toBe(faultText(MenuFault.PageWrong));
            for (const { menu } of [
                await google.runJob(),
                await google.runJob(),
            ]) {
                expect(menu).toMatchObject({
                    failure: { fault: MenuFault.PageWrong },
                    state: MenuRunState.Failed,
                });
            }
        } finally {
            await putPageBack();
        }
        expect(await google.keptMenus()).toBe(before);
        expect(await google.countAlerts(AlertKind.GoogleFailed)).toBe(1);
    });

    test('a dish without a single price stops the whole menu by name', async ({
        google,
    }) => {
        const { page } = google;
        await makeReady(google);
        await google.runJob();
        const before = await google.keptMenus();
        expect(before).not.toBeNull();
        const { dish: burger } = await google.readDish(
            await google.idOf('burger-tractor'),
        );
        await google.changeDish('pizza-zonnewijzer', {
            category_ids: burger.category_ids,
        });
        const { menu } = await google.runJob();
        expect(menu).toMatchObject({
            failure: { fault: MenuFault.NoFixedPrice },
            state: MenuRunState.Failed,
        });
        expect(await google.keptMenus()).toBe(before);
        await page.goto(dashboard(GOOGLE_PAGE));
        await page
            .getByRole('button', { name: 'Bekijk het voorbeeld' })
            .click();
        await expect(
            page.getByText(
                faultText(
                    MenuFault.NoFixedPrice,
                    dishOf('pizza-zonnewijzer').name,
                ),
            ),
        ).toBeVisible();
        await expect(page.getByRole('region', { name: 'Burgers' })).toHaveCount(
            0,
        );
    });

    test('scenario 2.6: is shown first, and nothing goes to Google', async ({
        google,
    }) => {
        const { page } = google;
        await makeReady(google);
        await page.goto(dashboard(GOOGLE_PAGE));
        await page
            .getByRole('button', { name: 'Bekijk het voorbeeld' })
            .click();
        await expect(
            page.getByText('Voorbeeld. Er is niets naar Google gestuurd: 11'),
        ).toBeVisible();
        const pizzas = page.getByRole('region', {
            name: categoryNames()[0],
        });
        for (const text of [
            'Pizza Kompas (Dun)',
            '12,83',
            'Pizza Kompas (Rand met extra kaas)',
            '15,18',
            'Vegetarisch',
        ]) {
            await expect(pizzas).toContainText(text);
        }
        expect(await google.keptMenus()).toBeNull();

        const { menu } = await google.preview();
        await google.runJob();
        expect(await google.sentMenu()).toEqual(menu);
    });

    test('scenario 2.7: shows the ingredients of a dish without a text', async ({
        google,
    }) => {
        await makeReady(google);
        await google.changeDish('burger-tractor', { subtitle: null });
        await google.runJob();
        const [{ description }] = itemOf(
            await google.sentMenu(),
            'burger-tractor',
        ).labels;
        expect(description.split(', ').toSorted()).toEqual([
            'Kaas',
            'Rundvlees',
        ]);
    });
});
