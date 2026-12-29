import AxeBuilder from '@axe-core/playwright';
import { mergeTests, type Page } from '@playwright/test';

import { test as contentTest } from '../content/content-test.ts';
import { expect } from '../fixtures/shop.ts';
import { LONGEST_CACHE_MS, ONE_PROJECT } from '../menu/shop-data.ts';
import { siteAddress } from '../pages/content.ts';
import {
    BOARD,
    BoardSteps,
    DesignKind,
    test as boardTest,
} from './board-steps.ts';
import { makeCreme } from './own-design.ts';

const test = mergeTests(boardTest, contentTest);

const LEVELS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const LOOK_AGAIN_MS = 3000;
const GROUPS = [
    ['Voor de tv', [DesignKind.Classic, DesignKind.Creme]],
    [
        'Om te printen',
        [DesignKind.Table, DesignKind.GrillMenu, DesignKind.MenuCard],
    ],
    ['Om te vouwen', [DesignKind.Trifold]],
] as const;

async function faultsOf(page: Page): Promise<string[]> {
    const { violations } = await new AxeBuilder({ page })
        .withTags(LEVELS)
        .analyze();
    return violations.map(
        ({ id, nodes }) =>
            `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`,
    );
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('1.1 the designs stand in three groups', async ({ designOf, page }) => {
    const board = new BoardSteps(page);
    await board.open();
    for (const [title, kinds] of GROUPS) {
        const group = page
            .locator('[data-purpose]')
            .filter({ has: page.getByRole('heading', { name: title }) });
        for (const kind of kinds) {
            const { address } = designOf(kind);
            await expect(
                group.locator(`[data-design="${address}"]`),
            ).toHaveCount(1);
        }
    }
    for (const [kind, size] of [
        [DesignKind.Creme, '1920 × 1080'],
        [DesignKind.MenuCard, 'A4 staand'],
        [DesignKind.Trifold, 'A4 gevouwen'],
    ] as const) {
        await expect(board.card(designOf(kind))).toContainText(size);
    }
    for (const kind of Object.values(DesignKind)) {
        await expect(board.card(designOf(kind))).toContainText(
            /Het hele menu staat erop\.|Alleen .+\./,
        );
    }
});

test('1.2 a changed price is on the designs a minute later', async ({
    content,
    make,
    page,
}, { project }) => {
    test.skip(project.name !== ONE_PROJECT, 'It makes a dish for the shop.');
    test.setTimeout(240_000);
    const category = await make.hiddenCategory();
    const dish = await make.dish({
        change: { category_ids: [category.id] },
        details: { hidden: false },
        priceCents: 777,
    });
    const design = await makeCreme(content, {
        creme_special_categories: [category.id],
    });
    const board = new BoardSteps(page);
    const untilItShows = async (price: string): Promise<void> => {
        await expect(async () => {
            const answer = await page.request.get(siteAddress(BOARD));
            const sent = await answer.text();
            for (const part of [design.address, dish.name, price]) {
                expect(sent).toContain(part);
            }
        }).toPass({ intervals: [LOOK_AGAIN_MS], timeout: LONGEST_CACHE_MS });
        await board.open();
        const screen = await board.goToScreen(design, category.name);
        await expect(screen).toContainText(dish.name);
        await expect(screen).toContainText(price);
    };
    await untilItShows('7,77');
    await make.change(dish.id, { price_cents: 888 });
    await untilItShows('8,88');
});

test('1.3 arrows, a swipe and the keys show the next screen', async ({
    designOf,
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const card = board.card(designOf(DesignKind.Creme));
    const total = (await board.screenNames(designOf(DesignKind.Creme))).length;
    const isAt = (place: number): Promise<void> =>
        expect(card.getByText(`${place} van ${total}`)).toBeVisible();

    await card.scrollIntoViewIfNeeded();
    await expect(board.previous(designOf(DesignKind.Creme))).toBeDisabled();
    await board.next(designOf(DesignKind.Creme)).click();
    await isAt(2);

    await board.currentScreen(designOf(DesignKind.Creme)).focus();
    await page.keyboard.press('ArrowRight');
    await isAt(3);
    await expect(board.currentScreen(designOf(DesignKind.Creme))).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await isAt(2);

    const box = await board
        .currentScreen(designOf(DesignKind.Creme))
        .boundingBox();
    if (box === null) {
        throw new Error('The screen is not in view.');
    }
    const height = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, height);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, height, { steps: 8 });
    await page.mouse.up();
    await isAt(3);
    expect(page.context().pages()).toHaveLength(1);
});

test('screens far away are not drawn yet', async ({ designOf, page }) => {
    const board = new BoardSteps(page);
    await board.open();
    const drawn = (): Promise<number> =>
        page.locator('[data-design] [data-screen-format]').count();
    const names = await board.screenNames(designOf(DesignKind.Creme));
    await board.card(designOf(DesignKind.Creme)).scrollIntoViewIfNeeded();
    await expect.poll(drawn).toBeGreaterThan(0);
    await expect(
        board.card(designOf(DesignKind.Creme)).locator('[data-screen-format]'),
    ).toHaveCount(Math.min(2, names.length));
});

test('1.4 a screen opens as a plain picture of its own size', async ({
    designOf,
    isMobile,
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const picture = await board.view(designOf(DesignKind.MenuCard));
    const screen = picture.locator('[data-screen-format]');
    await expect(screen).toHaveCount(1);
    await expect(screen).toHaveCSS('width', '794px');
    await expect(screen).toHaveCSS('height', '1123px');
    if (isMobile) {
        expect(await picture.evaluate(() => innerWidth)).toBe(794);
    }
    await expect(board.card(designOf(DesignKind.MenuCard))).toBeVisible();
});

test('1.5 an address with a design shows it in the middle', async ({
    designOf,
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open(`?ontwerp=${designOf(DesignKind.Trifold).address}`);
    await expect
        .poll(() =>
            board.card(designOf(DesignKind.Trifold)).evaluate((card) => {
                const { bottom, top } = card.getBoundingClientRect();
                return Math.abs((top + bottom) / 2 - innerHeight / 2);
            }),
        )
        .toBeLessThan(80);
});

test('2.1 and 2.2 dark counts everywhere and is remembered', async ({
    designOf,
    page,
}) => {
    const board = new BoardSteps(page);
    const themes = (): Promise<(null | string)[]> =>
        page
            .locator('[data-design] [data-screen-format]')
            .evaluateAll((screens) => [
                ...new Set(
                    screens.map((screen) => screen.dataset.screenTheme ?? null),
                ),
            ]);
    await board.open();
    await expect.poll(themes).toEqual(['light']);
    await board.unfoldReceipt();
    await board.receipt.getByRole('button', { name: 'Donker' }).click();
    await expect.poll(themes).toEqual(['dark']);
    await expect(page).toHaveURL(/thema=donker/);

    await board.open();
    await expect.poll(themes).toEqual(['dark']);
    const picture = await board.view(designOf(DesignKind.Classic));
    await expect(
        picture.locator('[data-screen-format]').filter({ visible: true }),
    ).toHaveAttribute('data-screen-theme', 'dark');

    await board.open('?thema=licht');
    await expect.poll(themes).toEqual(['light']);
});

test('what is taken off the receipt comes back with one press', async ({
    designOf,
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const card = board.card(designOf(DesignKind.Table));
    await card.getByRole('button', { name: 'Beide op de bon' }).click();
    await expect(board.receipt).toContainText('2 gekozen');
    await expect(page).toHaveURL(/keuze=/);
    await card.getByRole('button', { name: 'Haal van de bon' }).click();
    await expect(board.receipt).not.toContainText('gekozen');
    await board
        .message(`${designOf(DesignKind.Table).name} van de bon gehaald`)
        .getByRole('button', { name: 'Ongedaan maken' })
        .click();
    await expect(board.receipt).toContainText('2 gekozen');

    await page.reload();
    await expect(board.receipt).toContainText('2 gekozen');
});

test('a screen that is gone falls off the receipt', async ({
    designOf,
    page,
}) => {
    const board = new BoardSteps(page);
    const { address } = designOf(DesignKind.Table);
    await board.open(`?keuze=${address}:grill,${address}:weg,oud:1`);
    await expect(board.receipt).toContainText('1 gekozen');
});

test('the receipt has no accessibility faults', async ({ designOf, page }) => {
    const board = new BoardSteps(page);
    await board.open(`?keuze=${designOf(DesignKind.Table).address}:grill`);
    await board.unfoldReceipt();
    expect(await faultsOf(page)).toEqual([]);
});

test('the page and its designs are in the language of the address', async ({
    designOf,
    page,
}) => {
    const { address } = designOf(DesignKind.Creme);
    await page.goto(siteAddress('/fa/menu-tv/'));
    const card = page.locator(`[data-design="${address}"]`);
    await expect(card).toBeVisible();
    await expect(page.locator('main')).not.toContainText('Van de grill');
    await expect(
        card.getByRole('button', { name: 'فقط این نما' }),
    ).toBeVisible();
    const link = card.locator('[data-current-screen]');
    await expect(link).toHaveAttribute(
        'href',
        new RegExp(`^/menu-scherm/fa/${address}`),
    );
    await page.goto(siteAddress((await link.getAttribute('href')) ?? ''));
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('[data-screen-format]')).toHaveAttribute(
        'lang',
        'fa',
    );
});

test('a design on paper has the same number of sides in every language', async ({
    designOf,
    page,
}) => {
    for (const language of ['', '/de', '/uk']) {
        await page.goto(siteAddress(`${language}/menu-tv/`));
        for (const [kind, sides] of [
            [DesignKind.Trifold, 2],
            [DesignKind.Table, 2],
            [DesignKind.GrillMenu, 2],
            [DesignKind.MenuCard, 4],
        ] as const) {
            await expect(
                page
                    .locator(`[data-design="${designOf(kind).address}"]`)
                    .locator('[data-slot="carousel-item"]'),
            ).toHaveCount(sides);
        }
    }
});

test('the page has no order bar and stays out of Google', async ({ page }) => {
    const board = new BoardSteps(page);
    await board.open();
    await expect(
        page.getByRole('navigation', { name: 'Bestellen' }),
    ).toBeHidden();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        /noindex/,
    );
});
