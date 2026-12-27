import { expect, test } from '../content/content-test.ts';
import { dishOf, ONE_PROJECT } from '../menu/shop-data.ts';
import { BoardSteps, DESIGN } from './board-steps.ts';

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

test('4.2 a category without a place gets an extra screen', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const screen = await board.goToScreen(DESIGN.Creme, /Toetjes/);
    await expect(screen).toContainText(dishOf('taart-honingraat').name);
    await expect(board.card(DESIGN.Table)).not.toContainText('Toetjes');
});

test('4.3 an empty title shows the names of the categories', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    await board.open();
    const [first] = await board.screenNames(DESIGN.Creme);
    expect(first).toMatch(/van de proefkeuken/);
    expect(first).toMatch(/Dichtgevouwen/);
});

test('4.4 a box leaves out the dish that is gone', async ({ page }) => {
    const board = new BoardSteps(page);
    await board.open();
    const screen = await board.goToScreen(DESIGN.Creme, /Schalen/);
    await expect(screen).toContainText('Om te delen');
    await expect(screen).toContainText(dishOf('gehakt-per-kilo').name);
});
