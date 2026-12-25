import { expect, test } from '../fixtures.ts';

const WIDEST_SPACE = 40;

test.beforeEach(async ({ catalogue, opening, storefront }) => {
    await storefront.open(catalogue.pages.home);
    await opening.shows(1);
});

test(
    'the dishes follow the scroll, down and up again',
    { tag: ['@core', '@layout'] },
    async ({ opening }) => {
        const count = await opening.count();
        for (let number = 1; number <= count; number++) {
            await opening.scrollTo(number);
            await opening.shows(number);
            await opening.holdsTheScreen();
        }
        await opening.scrollTo(1);
        await opening.shows(1);
    },
);

test(
    'the order bar stays until the last dish',
    { tag: '@layout' },
    async ({ opening, orderBar }) => {
        const count = await opening.count();
        for (let number = 1; number <= count; number++) {
            await opening.scrollTo(number);
            await opening.shows(number);
            await orderBar.stands();
        }
        await opening.scrollPast();
        await orderBar.isAway();
        await opening.scrollTo(count);
        await orderBar.stands();
    },
);

test('a dot chooses a dish and scrolling goes on from there', async ({
    hand,
    opening,
}) => {
    await hand.press(opening.dots.nth(3));
    await opening.shows(4);
    await opening.scrollTo(3);
    await opening.shows(3);
});

test('the arrows go one dish further and back', async ({ hand, opening }) => {
    await expect(opening.previous).toBeDisabled();
    await hand.press(opening.next);
    await opening.shows(2);
    await hand.press(opening.previous);
    await opening.shows(1);
    await hand.press(opening.dots.last());
    await expect(opening.next).toBeDisabled();
});

test(
    'the arrows stay in place in every category',
    { tag: '@layout' },
    async ({ hand, opening }) => {
        const before = await opening.arrowTops();
        for (const category of await opening.categories.all()) {
            await hand.press(category);
            await opening.shows(1);
            expect(await opening.arrowTops()).toEqual(before);
        }
    },
);

test(
    'every text is whole and stays clear of the bar',
    { tag: '@layout' },
    async ({ opening, orderBar }) => {
        for (let number = 1; number <= (await opening.count()); number++) {
            await opening.scrollTo(number);
            await opening.shows(number);
            expect(await opening.hiddenText()).toBe(0);
            await orderBar.stands();
            expect(await opening.spaceAbove(orderBar.root)).toBeGreaterThan(0);
        }
    },
);

test('another category starts at its first dish', async ({ hand, opening }) => {
    await opening.scrollTo(3);
    await opening.shows(3);
    const second = opening.categories.nth(1);
    await hand.press(second);
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await opening.shows(1);
    await opening.scrollTo(2);
    await opening.shows(2);
});

test(
    'swiping goes to the next dish and back',
    { tag: '@phone' },
    async ({ opening }) => {
        await opening.swipe(-1);
        await opening.shows(2);
        await opening.swipe(-1);
        await opening.shows(3);
        await opening.swipe(1);
        await opening.shows(2);
    },
);

test('a reload halfway shows the dish of that place', async ({
    opening,
    page,
}) => {
    await opening.scrollTo(4);
    await opening.shows(4);
    await page.reload();
    await opening.shows(4);
});

test(
    'the price follows the text without a hole',
    { tag: '@layout' },
    async ({ opening }) => {
        const spaces: number[] = [];
        for (let number = 1; number <= (await opening.count()); number++) {
            await opening.scrollTo(number);
            await opening.shows(number);
            spaces.push(await opening.spaceAbovePrice());
        }
        expect(Math.min(...spaces)).toBeGreaterThan(0);
        expect(Math.max(...spaces)).toBeLessThan(WIDEST_SPACE);
    },
);

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('the page scrolls on and the dots still work', async ({
        hand,
        opening,
        page,
    }) => {
        await hand.press(opening.dots.nth(2));
        await opening.shows(3);
        const before = await opening.stage.boundingBox();
        await page.evaluate(() => scrollBy({ behavior: 'instant', top: 200 }));
        await expect
            .poll(async () => (await opening.stage.boundingBox())?.y)
            .toBeLessThan((before?.y ?? 0) - 100);
        await opening.shows(3);
    });
});
