import { MenuFault } from '@minomarkt/medusa/src/workflows/google/menu-fault';
import {
    type MenuRun,
    MenuRunState,
    menuRunText,
} from '@minomarkt/medusa/src/workflows/google/menu-run';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import {
    ChoiceKind,
    DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard } from '../access/own-staff.ts';
import {
    type CatalogueMaker,
    type OwnDish,
    ownName,
} from '../fixtures/catalogue-maker.ts';
import type { FoundMenu } from '../fixtures/found-menu.ts';
import type { FoundPages } from '../fixtures/found-pages.ts';
import { ContentAdmin } from '../pages/content.ts';
import { ON_SITE_WITHIN_MS } from '../settings/settings-page.ts';
import {
    expect,
    GOOGLE_PAGE,
    type GoogleShop,
    type SentItem,
    type SentMenu,
    test,
} from './google-shop.ts';

const PAGE_LINKS = '/globals/page-links';
const CATEGORY = '[data-menu-category]';

const Prices = { Filled: 235, Thick: 60, Thin: 1283 } as const;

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

function itemOf(menu: SentMenu, { name }: Pick<OwnDish, 'name'>): SentItem {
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

async function makeListed(
    make: CatalogueMaker,
    menu: FoundMenu,
    { details = {}, ...wanted }: Parameters<CatalogueMaker['dish']>[0] = {},
): Promise<OwnDish> {
    const [category] = await menu.categories();
    const dish = await make.dish({
        ...wanted,
        change: { category_ids: [category?.id], ...wanted.change },
        details: { hidden: false, ...details },
    });
    if (wanted.isPublished !== false) {
        await menu.shown(dish);
    }
    return dish;
}

async function makeSized(
    make: CatalogueMaker,
    menu: FoundMenu,
): Promise<OwnDish> {
    const dish = await makeListed(make, menu, { priceCents: Prices.Thin });
    const group = await make.group({
        choices: [
            { label: 'Dun' },
            { label: 'Dik', priceCents: Prices.Thick },
            { label: 'Gevuld', priceCents: Prices.Filled },
        ],
        title: 'Bodem',
    });
    await make.useGroups(dish, [group]);
    return dish;
}

const StoredLinks = z.object({ menu: z.unknown().optional() });

async function takeMenuPageAway(
    ownerPage: Page,
    pages: FoundPages,
): Promise<() => Promise<void>> {
    const content = new ContentAdmin(ownerPage);
    await content.signIn();
    const save = async (menu: unknown): Promise<void> => {
        const saved = await content.ask('POST', PAGE_LINKS, { menu });
        expect(saved.ok(), await saved.text()).toBe(true);
    };
    const present = await content.ask('GET', `${PAGE_LINKS}?depth=0`);
    const { menu: before } = StoredLinks.parse(await present.json());
    const { id } = await pages.chosen(PageLink.About);
    await save(id);
    return () => save(before ?? null);
}

test.describe('the menu on Google', () => {
    test('scenario 2.1: is the menu of the site', async ({
        google,
        menu,
        page: site,
    }) => {
        await makeReady(google);
        const { menu: result } = await google.runJob();
        expect(result.state).toBe(MenuRunState.Sent);
        const sent = await google.sentMenu();
        expect(sent.sourceUrl).toMatch(/\/menu\/$/);
        await site.goto('/menu/');
        await expect(
            site.locator(CATEGORY).getByRole('heading', { level: 2 }),
        ).toHaveText(sectionNames(sent));

        const listed = (await menu.listed()).filter(
            ({ choiceGroups, name, offer }) =>
                choiceGroups.length === 0 &&
                offer === null &&
                itemsNamed(sent, name).length === 1,
        );
        const [dish] = listed;
        if (dish === undefined) {
            throw new Error('No plain dish stands on the menu at Google.');
        }
        const cents = dish.priceCents ?? 0;
        expect(itemOf(sent, dish).attributes.price).toMatchObject({
            nanos: (cents % 100) * 10_000_000,
            units: String(Math.floor(cents / 100)),
        });
        const spicy = listed.find(({ labels }) =>
            labels.includes(DishLabel.Spicy),
        );
        if (spicy !== undefined) {
            expect(itemOf(sent, spicy).attributes.spiciness).toBe('MEDIUM');
        }
        const green = listed.find(({ labels }) =>
            labels.includes(DishLabel.Vegetarian),
        );
        if (green !== undefined) {
            expect(itemOf(sent, green).attributes.dietaryRestriction).toContain(
                'VEGETARIAN',
            );
        }
    });

    test('scenario 2.2: shows one dish with its choices, cheapest first', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeSized(make, menu);
        await makeReady(google);
        await google.runJob();
        const item = itemOf(await google.sentMenu(), dish);
        expect(
            [item, ...item.options].map(
                ({ attributes: { price }, labels: [{ displayName }] }) => [
                    displayName,
                    price.units,
                    price.nanos,
                ],
            ),
        ).toEqual([
            [`${dish.name} (Dun)`, '12', 830_000_000],
            [`${dish.name} (Dik)`, '13', 430_000_000],
            [`${dish.name} (Gevuld)`, '15', 180_000_000],
        ]);
    });

    test('scenario 2.3: leaves out what is not for sale today', async ({
        google,
        make,
        menu,
    }) => {
        const today = dayOf(new Date());
        const preorder = (days: number) => ({
            details: {
                order_until: momentOf(
                    addDays(today, days),
                    '18:00',
                ).toISOString(),
                preorder_day: addDays(today, 4),
            },
        });
        const absent = [
            await makeListed(make, menu, { details: { hidden: true } }),
            await makeListed(make, menu, { isPublished: false }),
            await makeListed(make, menu, preorder(2)),
            await makeListed(make, menu, preorder(-1)),
        ];
        const off = await makeListed(make, menu);
        await make.do('/admin/shop/availability', {
            id: off.id,
            seen: 'on',
            wanted: 'off',
        });
        await makeReady(google);
        await google.runJob();
        const sent = await google.sentMenu();
        for (const { name } of absent) {
            expect(itemsNamed(sent, name), name).toEqual([]);
        }
        expect(itemsNamed(sent, off.name)).toHaveLength(1);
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
        pages,
    }) => {
        await makeReady(google);
        await google.runJob();
        const before = await google.keptMenus();
        expect(before).not.toBeNull();
        const putPageBack = await takeMenuPageAway(ownerPage, pages);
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
        make,
        menu,
    }) => {
        const { page } = google;
        await makeReady(google);
        await google.runJob();
        const before = await google.keptMenus();
        expect(before).not.toBeNull();
        const dish = await makeListed(make, menu);
        const filling = await make.group({
            choices: [{ label: 'Mais' }, { label: 'Ui' }, { label: 'Kool' }],
            kind: ChoiceKind.Multiple,
            maximum: 3,
            minimum: 2,
            title: 'Vulling',
        });
        await make.useGroups(dish, [filling]);
        const { menu: result } = await google.runJob();
        expect(result).toMatchObject({
            failure: { fault: MenuFault.NoFixedPrice },
            state: MenuRunState.Failed,
        });
        expect(await google.keptMenus()).toBe(before);
        await page.goto(dashboard(GOOGLE_PAGE));
        await page
            .getByRole('button', { name: 'Bekijk het voorbeeld' })
            .click();
        await expect(
            page.getByText(faultText(MenuFault.NoFixedPrice, dish.name)),
        ).toBeVisible();
        const [category] = await menu.categories();
        await expect(
            page.getByRole('region', { name: category?.name ?? '' }),
        ).toHaveCount(0);
    });

    test('scenario 2.6: is shown first, and nothing goes to Google', async ({
        google,
        make,
        menu,
    }) => {
        const { page } = google;
        const dish = await makeSized(make, menu);
        await makeReady(google);
        await page.goto(dashboard(GOOGLE_PAGE));
        await page
            .getByRole('button', { name: 'Bekijk het voorbeeld' })
            .click();
        await expect(
            page.getByText(/Voorbeeld\. Er is niets naar Google gestuurd: \d+/),
        ).toBeVisible();
        const [category] = await menu.categories();
        const section = page.getByRole('region', {
            name: category?.name ?? '',
        });
        for (const text of [
            `${dish.name} (Dun)`,
            '12,83',
            `${dish.name} (Gevuld)`,
            '15,18',
        ]) {
            await expect(section).toContainText(text);
        }
        expect(await google.keptMenus()).toBeNull();

        const preview = await google.preview();
        await google.runJob();
        expect(await google.sentMenu()).toEqual(preview.menu);
    });

    test('scenario 2.7: shows the ingredients of a dish without a text', async ({
        google,
        make,
        menu,
    }) => {
        const terms = [
            await make.term(TermKind.Ingredient, ownName('Verzonnen kaas')),
            await make.term(TermKind.Ingredient, ownName('Verzonnen vlees')),
        ];
        const dish = await makeListed(make, menu, {
            change: { subtitle: null, term_ids: terms.map(({ id }) => id) },
        });
        await makeReady(google);
        await google.runJob();
        const [{ description }] = itemOf(await google.sentMenu(), dish).labels;
        expect(description.split(', ').toSorted()).toEqual(
            terms.map(({ name }) => name).toSorted(),
        );
    });
});
