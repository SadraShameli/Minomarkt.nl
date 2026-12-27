import { expect, test } from '../content/content-test.ts';
import { namesIn, twoCategories } from '../menu/catalogue-steps.ts';
import { LONGEST_CACHE_MS, ONE_PROJECT } from '../menu/shop-data.ts';
import { type BoardDesign, BoardSteps } from './board-steps.ts';
import { makeCreme } from './own-design.ts';

function openWith(board: BoardSteps, design: BoardDesign): Promise<void> {
    return expect(async () => {
        await board.open();
        await expect(board.card(design)).toHaveCount(1, { timeout: 1000 });
    }).toPass({ timeout: LONGEST_CACHE_MS });
}

test.describe('in the content admin', () => {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The content admin is the same in every browser.',
        );
    });

    test('4.1 only the settings of the chosen kind show', async ({
        content,
    }) => {
        await content.open('/collections/menu-designs/create');
        const { page } = content;
        const choose = async (kind: string): Promise<void> => {
            await page.locator('#field-design').click();
            await page.getByRole('option', { exact: true, name: kind }).click();
        };
        const ofCreme = page.getByLabel('Scherm 1 · Bovenregel');
        const ofTable = page.getByLabel('Grillkaart · Tekst naast sectietitel');

        await choose('TV · Crème');
        await expect(ofCreme).toHaveValue('Uit de oven · 100% halal');
        await expect(ofTable).toBeHidden();
        await choose('Drukwerk · Tafelmenu A5');
        await expect(ofTable).toHaveValue('100% halal vlees');
        await expect(ofCreme).toBeHidden();
    });
});

test.describe('an own design', () => {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The designs belong to the whole shop, so one browser makes one.',
        );
        test.slow();
    });

    test('4.2 a category without a place gets an extra screen', async ({
        content,
        menu,
        page,
    }) => {
        const [placed, other] = await twoCategories(menu);
        const design = await makeCreme(content, {
            creme_special_categories: [placed.id],
        });
        const [dish] = await namesIn(menu, other);
        const board = new BoardSteps(page);
        await openWith(board, design);
        const screen = await board.goToScreen(design, other.name);
        await expect(screen).toContainText(dish ?? '');
    });

    test('4.3 an empty title shows the names of the categories', async ({
        content,
        menu,
        page,
    }) => {
        const [first, second] = await twoCategories(menu);
        const design = await makeCreme(content, {
            creme_special_categories: [first.id],
            creme_special_panel_categories: [second.id],
        });
        const board = new BoardSteps(page);
        await openWith(board, design);
        const [name] = await board.screenNames(design);
        expect(name).toContain(first.name);
        expect(name).toContain(second.name);
    });

    test('4.4 a box leaves out the dish that is gone', async ({
        content,
        menu,
        page,
    }) => {
        const [category] = await twoCategories(menu);
        const dish = await menu.dish();
        const design = await makeCreme(content, {
            creme_grill_left_categories: [category.id],
            creme_grill_panel_products: ['prod_verdwenen', dish.id],
            creme_grill_panel_title: 'Om te delen',
        });
        const board = new BoardSteps(page);
        await openWith(board, design);
        const screen = await board.goToScreen(design, category.name);
        await expect(screen).toContainText('Om te delen');
        await expect(screen).toContainText(dish.name);
    });
});
