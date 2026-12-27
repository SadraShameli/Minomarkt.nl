import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectAccessible, walkWithTab } from '../fixtures/accessibility.ts';
import { chooseBefore, NOTHING, noticeOf } from '../measuring/visit.ts';

const PARTS_PAGE = '/onderdelen/';
const FRAME_PAGE = '/contact/';
const PHONE_WIDTH = 801;
const SMALLEST_SIZE = 44;
const LONGEST_OWN_MOVEMENT_MS = 5000;
const SPARE_MS = 1000;
const NARROW_SCREENS = {
    '200% letters on a phone': { height: 422, width: 195 },
    '320 pixels': { height: 568, width: 320 },
} as const;
const HEADER = 'header:not(main header)';
const FRAME = [HEADER, '[data-messages-above=bar]', 'footer'] as const;

function barOf(page: Page): Locator {
    return page.getByRole('group', { name: 'Voorbeeld van de bovenbalk' });
}

function messagesOf(page: Page): Locator {
    return page.locator(
        '[data-slot="toast-viewport"] [data-slot="toast"]:not([data-ending-style])',
    );
}

async function showBar(page: Page): Promise<void> {
    await page.goto(PARTS_PAGE);
    await barOf(page).evaluate((bar) => {
        bar.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
}

async function pressExample(page: Page, name: string): Promise<void> {
    await page
        .locator('section[aria-labelledby="messages"]')
        .getByRole('button', { exact: true, name })
        .click();
}

const OPENED: Readonly<Record<string, (page: Page) => Promise<void>>> = {
    'a message': async (page) => {
        await page.goto(PARTS_PAGE);
        await pressExample(page, 'Fout');
        await expect(messagesOf(page)).toHaveCount(1);
    },
    'a window': async (page) => {
        await page.goto(PARTS_PAGE);
        await pressExample(page, 'Venster');
        await expect(page.getByRole('dialog')).toBeVisible();
    },
    'the cookie notice': async (page) => {
        await page.context().clearCookies();
        await page.goto(FRAME_PAGE);
        await expect(noticeOf(page)).toBeVisible();
    },
    'the menu': async (page) => {
        await showBar(page);
        await barOf(page)
            .getByRole('button', { exact: true, name: 'Menu' })
            .click();
        await expect(
            (page.viewportSize()?.width ?? 0) < PHONE_WIDTH
                ? page.getByRole('dialog', { name: 'Menu' })
                : page.locator('[data-slot=navigation-menu-popup]').first(),
        ).toBeVisible();
    },
};

async function expectNothingSideways(page: Page): Promise<void> {
    expect(
        await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        ),
        'nothing is wider than the screen',
    ).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    for (const address of [PARTS_PAGE, FRAME_PAGE]) {
        test(`${address} follows WCAG 2.2 AA`, async ({ page }) => {
            await page.goto(address);
            await expectAccessible(page);
        });

        test(`${address} can be walked with Tab`, async ({
            browserName,
            page,
        }) => {
            test.skip(browserName === 'webkit', 'Safari skips links with Tab');
            test.slow();
            await page.goto(address);
            await walkWithTab(page);
        });

        for (const [name, screen] of Object.entries(NARROW_SCREENS)) {
            test(`${address} fits with ${name}`, async ({ page }) => {
                await page.setViewportSize(screen);
                await page.goto(address);
                await expectNothingSideways(page);
                await expectAccessible(page);
            });
        }
    }

    for (const [name, open] of Object.entries(OPENED)) {
        test(`${name} follows WCAG 2.2 AA when it is open`, async ({
            page,
        }) => {
            await open(page);
            await expectAccessible(page);
        });

        test(`${name} can be walked with Tab when it is open`, async ({
            browserName,
            page,
        }) => {
            test.skip(browserName === 'webkit', 'Safari skips links with Tab');
            test.slow();
            await open(page);
            await walkWithTab(page);
        });

        for (const [size, screen] of Object.entries(NARROW_SCREENS)) {
            test(`${name} fits with ${size}`, async ({ page }) => {
                await page.setViewportSize(screen);
                await open(page);
                await expectNothingSideways(page);
                await expectAccessible(page);
            });
        }
    }

    test('nothing moves on the page of parts', async ({ page }) => {
        await page.goto(PARTS_PAGE);
        expect(
            await page.evaluate(() =>
                document
                    .getAnimations()
                    .filter(({ playState }) => playState === 'running')
                    .map(({ effect }) =>
                        effect instanceof KeyframeEffect
                            ? effect.target?.outerHTML.slice(0, 120)
                            : '',
                    ),
            ),
        ).toEqual([]);
    });
});

test('nothing in the frame moves by itself for more than 5 seconds', async ({
    page,
}) => {
    await page.goto(FRAME_PAGE);
    await page.waitForTimeout(LONGEST_OWN_MOVEMENT_MS + SPARE_MS);
    const moving = await page.evaluate(
        (frame) =>
            document
                .getAnimations()
                .filter(({ playState }) => playState === 'running')
                .flatMap(({ effect }) =>
                    effect instanceof KeyframeEffect &&
                    effect.target?.closest(frame)
                        ? [effect.target.outerHTML.slice(0, 120)]
                        : [],
                ),
        FRAME.join(','),
    );
    expect(moving).toEqual([]);
});

test('the page speaks Dutch', async ({ page }) => {
    for (const address of [PARTS_PAGE, FRAME_PAGE]) {
        await page.goto(address);
        await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
    }
});

test('the first Tab shows the way to the content', async ({
    browserName,
    page,
}) => {
    test.skip(browserName === 'webkit', 'Safari skips links with Tab');
    await page.goto(FRAME_PAGE);
    await page.keyboard.press('Tab');
    const link = page.getByRole('link', { name: 'Naar inhoud' });
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#content$/);
});

test('the ring is 3 pixels wide, and stands 3 pixels away', async ({
    browserName,
    page,
}) => {
    test.skip(browserName === 'webkit', 'Safari skips links with Tab');
    await page.goto(PARTS_PAGE);
    const first = page
        .locator('section[aria-labelledby="buttons"]')
        .getByRole('button')
        .first();
    const next = page
        .locator('section[aria-labelledby="buttons"]')
        .getByRole('button')
        .nth(1);
    await first.focus();
    await page.keyboard.press('Tab');
    await expect(next).toBeFocused();
    await expect(next).toHaveCSS('outline-style', 'solid');
    await expect(next).toHaveCSS('outline-width', '3px');
    await expect(next).toHaveCSS('outline-offset', '3px');
});

test('no ring shows on what gets the focus by itself after a click', async ({
    page,
}) => {
    await page.goto(PARTS_PAGE);
    await pressExample(page, 'Venster');
    const focused = page.getByRole('dialog').locator(':focus');
    await expect(focused.or(page.locator('[role=dialog]:focus'))).toHaveCSS(
        'outline-style',
        'none',
    );
});

test('a field with a mistake stands in view', async ({ page }) => {
    await page.goto(PARTS_PAGE);
    const sign = page
        .getByRole('region', { exact: true, name: 'Berichtpagina' })
        .locator('[data-slot="notice-sign"]')
        .filter({
            has: page.getByRole('button', {
                exact: true,
                name: 'Pagina openen',
            }),
        });
    await sign.getByRole('button', { name: 'Pagina openen' }).click();
    const field = sign.getByLabel('Wachtwoord');
    await expect(field).toBeFocused();
    await expect(field).toBeInViewport({ ratio: 1 });
    const isBelowHeader = await field.evaluate(
        (element, header) =>
            element.getBoundingClientRect().top >=
            (document.querySelector(header)?.getBoundingClientRect().bottom ??
                0),
        HEADER,
    );
    expect(isBelowHeader).toBe(true);
});

test('every row that slides has buttons for a step', async ({ page }) => {
    await page.goto(PARTS_PAGE);
    const withoutButtons = await page
        .locator('[data-slot=carousel]')
        .evaluateAll((rows) =>
            rows
                .filter((row) => {
                    const track = row.querySelector(
                        '[data-slot=carousel-content]',
                    );
                    return (
                        track !== null &&
                        track.scrollWidth > track.clientWidth + 1 &&
                        row.querySelectorAll(
                            ':is([data-slot=carousel-previous], [data-slot=carousel-next])',
                        ).length < 2
                    );
                })
                .map((row) => row.outerHTML.slice(0, 120)),
        );
    expect(withoutButtons).toEqual([]);
});

test('every control of the frame is at least 44 by 44 pixels', async ({
    page,
}) => {
    await page.goto(FRAME_PAGE);
    for (const part of FRAME) {
        for (const control of await page
            .locator(part)
            .locator('a[href], button')
            .filter({ visible: true })
            .all()) {
            await control.scrollIntoViewIfNeeded();
            const tooSmall = await control.evaluate((element, size) => {
                if (element.closest('[inert]') !== null) {
                    return null;
                }
                const { height, left, top, width } =
                    element.getBoundingClientRect();
                const reach = size / 2 - 1;
                const [x, y] = [left + width / 2, top + height / 2];
                const isHit = [
                    [x - reach, y],
                    [x + reach, y],
                    [x, y - reach],
                    [x, y + reach],
                ].every(([atX = 0, atY = 0]) =>
                    element.contains(document.elementFromPoint(atX, atY)),
                );
                return isHit
                    ? null
                    : `${width} by ${height}: ${element.outerHTML.slice(0, 120)}`;
            }, SMALLEST_SIZE);
            expect.soft(tooSmall).toBeNull();
        }
    }
});
