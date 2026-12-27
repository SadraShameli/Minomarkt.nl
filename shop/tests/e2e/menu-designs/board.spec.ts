import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { FlowTag } from '@minomarkt/tests/flows';
import { expect } from '../fixtures/shop.ts';
import {
    LONGEST_FOLLOWING_MS,
    ONE_PROJECT,
    test,
} from '../search/own-dishes.ts';
import { BoardSteps, DESIGN } from './board-steps.ts';

const LEVELS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const LOOK_AGAIN_MS = 3000;
const GROUPS = [
    ['Voor de tv', [DESIGN.Classic, DESIGN.Creme]],
    ['Om te printen', [DESIGN.Table, DESIGN.GrillMenu, DESIGN.MenuCard]],
    ['Om te vouwen', [DESIGN.Trifold]],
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

test(
    '1.1 six designs stand in three groups',
    { tag: FlowTag.MenuDesigns },
    async ({ page }) => {
        const board = new BoardSteps(page);
        await board.open();
        for (const [title, designs] of GROUPS) {
            const group = page
                .locator('[data-purpose]')
                .filter({ has: page.getByRole('heading', { name: title }) });
            await expect(group.locator('[data-design]')).toHaveCount(
                designs.length,
            );
            expect(
                await group
                    .locator('[data-design]')
                    .evaluateAll((cards) =>
                        cards.map((card) => card.getAttribute('data-design')),
                    ),
            ).toEqual(designs.map(({ address }) => address));
        }
        await expect(board.card(DESIGN.Creme)).toContainText('1920 × 1080');
        await expect(board.card(DESIGN.MenuCard)).toContainText('A4 staand');
        await expect(board.card(DESIGN.Trifold)).toContainText(
            'A4 gevouwen',
        );
        await expect(board.card(DESIGN.Trifold)).toContainText(
            'Het hele menu staat erop.',
        );
        await expect(board.card(DESIGN.Table)).toContainText(/Alleen .+\./);
    },
);

test('1.2 a changed price is on the designs a minute later', async ({
    ownDishes,
    page,
}, { project }) => {
    test.skip(project.name !== ONE_PROJECT, 'It makes a dish for the shop.');
    test.setTimeout(240_000);
    const name = `Verzonnen lampion ${Date.now()}`;
    const board = new BoardSteps(page);
    const { id } = await ownDishes.make({ name });
    const untilItShows = (price: string): Promise<void> =>
        expect(async () => {
            await board.open();
            const screen = await board.goToScreen(
                DESIGN.Creme,
                /winkeltje/i,
            );
            await expect(screen).toContainText(name, { timeout: 1000 });
            await expect(screen).toContainText(price, { timeout: 1000 });
        }).toPass({
            intervals: [LOOK_AGAIN_MS],
            timeout: LONGEST_FOLLOWING_MS,
        });
    await untilItShows('7,77');
    await ownDishes.change(id, { price_cents: 888 });
    await untilItShows('8,88');
});

test('1.3 arrows, a swipe and the keys show the next screen', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const card = board.card(DESIGN.Creme);
    const total = (await board.screenNames(DESIGN.Creme)).length;
    const isAt = (place: number): Promise<void> =>
        expect(card.getByText(`${place} van ${total}`)).toBeVisible();

    await card.scrollIntoViewIfNeeded();
    await expect(board.previous(DESIGN.Creme)).toBeDisabled();
    await board.next(DESIGN.Creme).click();
    await isAt(2);

    await board.currentScreen(DESIGN.Creme).focus();
    await page.keyboard.press('ArrowRight');
    await isAt(3);
    await expect(board.currentScreen(DESIGN.Creme)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await isAt(2);

    const box = await board.currentScreen(DESIGN.Creme).boundingBox();
    if (box === null) {
        throw new Error('The screen is not in view.');
    }
    const height = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, height);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, height, { steps: 8 });
    await page.mouse.up();
    await isAt(3);
    await expect(board.viewer).toBeHidden();
});

test('screens far away are not drawn yet', async ({ page }) => {
    const board = new BoardSteps(page);
    await board.open();
    const drawn = (): Promise<number> =>
        page
            .locator('[data-design] [data-screen-format]')
            .count();
    const names = await board.screenNames(DESIGN.Creme);
    await board.card(DESIGN.Creme).scrollIntoViewIfNeeded();
    await expect.poll(drawn).toBeGreaterThan(0);
    await expect(
        board.card(DESIGN.Creme).locator('[data-screen-format]'),
    ).toHaveCount(Math.min(2, names.length));
});

test('1.4 the viewer makes a page larger and goes to the next', async ({
    isMobile,
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    await board.view(DESIGN.MenuCard);
    const total = (await board.screenNames(DESIGN.MenuCard)).length;
    await expect(board.viewer).toContainText('A4 staand');
    await expect.poll(() => board.place()).toEqual({ at: 1, total });

    const zoom = board.zoom();
    const larger = board.viewer.getByRole('button', { name: 'Groter' });
    const smaller = board.viewer.getByRole('button', { name: 'Kleiner' });
    await expect(smaller).toBeDisabled();
    for (const share of ['150%', '200%', '250%', '300%', '350%', '400%']) {
        await larger.click();
        await expect(zoom).toHaveText(share);
    }
    await expect(larger).toBeDisabled();
    await zoom.click();
    await expect(zoom).toHaveText('100%');
    await zoom.click();
    await expect(zoom).toHaveText('200%');
    await zoom.click();

    const film = board.viewer.getByRole('group', { name: /Proefmenukaart/ });
    const shown = film.locator('[data-film-page="0"]');
    await shown.click({ position: { x: 40, y: 40 } });
    await expect(zoom).toHaveText(isMobile ? '300%' : '200%');
    await page.waitForTimeout(350);
    await shown.click();
    await expect(zoom).toHaveText('100%');

    await board.viewer.getByRole('button', { name: 'Volgende' }).click();
    await expect.poll(() => board.place()).toEqual({ at: 2, total });

    await page.keyboard.press('Escape');
    await expect(board.viewer).toBeHidden();
    await expect(board.currentScreen(DESIGN.MenuCard)).toBeFocused();
});

test('1.4 the viewer listens to the wheel, a drag and the keys', async ({
    isMobile,
    page,
}) => {
    test.skip(isMobile, 'A phone has no wheel and no keys');
    const board = new BoardSteps(page);
    await board.open();
    await board.view(DESIGN.MenuCard);
    const total = (await board.screenNames(DESIGN.MenuCard)).length;
    const zoom = board.zoom();
    const film = board.viewer.getByRole('group', { name: /Proefmenukaart/ });
    const shown = film.locator('[data-film-page="0"]');
    await expect(film).toBeFocused();

    await page.keyboard.press('ArrowRight');
    await expect.poll(() => board.place()).toEqual({ at: 2, total });
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => board.place()).toEqual({ at: 1, total });
    await page.keyboard.press('+');
    await expect(zoom).toHaveText('150%');
    await page.keyboard.press('-');
    await expect(zoom).toHaveText('100%');

    await shown.hover();
    await page.keyboard.down('Control');
    for (let turn = 0; turn < 8; turn += 1) {
        await page.mouse.wheel(0, -100);
    }
    await expect(zoom).not.toHaveText('100%');
    const before = await shown.boundingBox();
    await page.keyboard.up('Control');
    await page.mouse.down();
    await page.mouse.move(300, 260, { steps: 6 });
    await page.mouse.up();
    const after = await shown.boundingBox();
    expect([after?.x, after?.y]).not.toEqual([before?.x, before?.y]);
    await expect(zoom).not.toHaveText('100%');

    await page.keyboard.down('Control');
    for (let turn = 0; turn < 20; turn += 1) {
        await page.mouse.wheel(0, 100);
    }
    await page.keyboard.up('Control');
    await expect(zoom).toHaveText('100%');
    await expect.poll(() => board.place()).toEqual({ at: 1, total });
});

test('1.5 an address with a design shows it in the middle', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open(`?view=${DESIGN.Trifold.address}`);
    await expect
        .poll(() =>
            board.card(DESIGN.Trifold).evaluate((card) => {
                const { bottom, top } = card.getBoundingClientRect();
                return Math.abs((top + bottom) / 2 - innerHeight / 2);
            }),
        )
        .toBeLessThan(80);
});

test('2.1 and 2.2 dark counts everywhere and is remembered', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    const themes = (): Promise<(null | string)[]> =>
        page
            .locator('[data-design] [data-screen-format]')
            .evaluateAll((screens) => [
                ...new Set(
                    screens.map((screen) =>
                        screen.getAttribute('data-screen-theme'),
                    ),
                ),
            ]);
    await board.open();
    await expect.poll(themes).toEqual(['light']);
    await board.unfoldReceipt();
    await board.receipt.getByRole('button', { name: 'Donker' }).click();
    await expect.poll(themes).toEqual(['dark']);
    await expect(page).toHaveURL(/theme=dark/);

    await board.open();
    await expect.poll(themes).toEqual(['dark']);
    await board.view(DESIGN.Classic);
    await expect(
        board.viewer.locator(
            '[data-screen-format][data-screen-theme="light"]',
        ),
    ).toHaveCount(0);
    await page.keyboard.press('Escape');

    await board.open('?theme=light');
    await expect.poll(themes).toEqual(['light']);
});

test('what is taken off the receipt comes back with one press', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const card = board.card(DESIGN.Table);
    await card.getByRole('button', { name: 'Beide op de bon' }).click();
    await expect(board.receipt).toContainText('2 gekozen');
    await expect(page).toHaveURL(/selection=/);
    await card.getByRole('button', { name: 'Haal van de bon' }).click();
    await expect(board.receipt).not.toContainText('gekozen');
    await board
        .message(`${DESIGN.Table.name} van de bon gehaald`)
        .getByRole('button', { name: 'Ongedaan maken' })
        .click();
    await expect(board.receipt).toContainText('2 gekozen');

    await page.reload();
    await expect(board.receipt).toContainText('2 gekozen');
});

test('a screen that is gone falls off the receipt', async ({ page }) => {
    const board = new BoardSteps(page);
    const { address } = DESIGN.Table;
    await board.open(`?selection=${address}:grill,${address}:weg,oud:1`);
    await expect(board.receipt).toContainText('1 gekozen');
});

test('the receipt and the viewer have no accessibility faults', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open(`?selection=${DESIGN.Table.address}:grill`);
    await board.unfoldReceipt();
    expect(await faultsOf(page)).toEqual([]);
    await board.receipt
        .getByRole('button', { name: /^Bekijk/ })
        .first()
        .click();
    await expect(board.viewer).toBeVisible();
    expect(await faultsOf(page)).toEqual([]);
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
