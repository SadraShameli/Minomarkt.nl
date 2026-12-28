import { expect, test } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { openReady } from '../fixtures/ready.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { FRAME_PAGE, OPENED, openFilters } from './opened.ts';

const PAGES_WITH_ROWS = ['/winkel/', '/over-ons/'];
const SMALLEST_SIZE = 44;
const STANDS_STILL = [
    'composite',
    'computedOffset',
    'easing',
    'offset',
    'opacity',
    'visibility',
] as const;
const LONGEST_OWN_MOVEMENT_MS = 5000;
const SPARE_MS = 1000;
const NARROW_SCREENS = {
    '200% letters on a phone': { height: 422, width: 195 },
    '320 pixels': { height: 568, width: 320 },
} as const;
const HEADER = 'header:not(main header)';
const FRAME = [HEADER, '[data-messages-above=bar]', 'footer'] as const;

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    for (const [name, screen] of Object.entries(NARROW_SCREENS)) {
        test(`the frame fits with ${name}`, async ({ page }) => {
            await page.setViewportSize(screen);
            await page.goto(FRAME_PAGE);
            await expectNothingSideways(page);
            await expectAccessible(page);
        });
    }

    for (const [name, open] of Object.entries(OPENED)) {
        test(`${name} follows WCAG 2.2 AA when it is open`, async ({
            page,
        }) => {
            await open(page);
            await expectAccessible(page);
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

    test('nothing moves', async ({ page }) => {
        await page.goto(FRAME_PAGE);
        expect(
            await page.evaluate(
                (stands: readonly string[]) =>
                    document
                        .getAnimations()
                        .filter(({ playState }) => playState === 'running')
                        .flatMap(({ effect }) =>
                            effect instanceof KeyframeEffect &&
                            effect
                                .getKeyframes()
                                .some((frame) =>
                                    Object.keys(frame).some(
                                        (name) => !stands.includes(name),
                                    ),
                                )
                                ? [effect.target?.outerHTML.slice(0, 120)]
                                : [],
                        ),
                STANDS_STILL,
            ),
        ).toEqual([]);
    });
});

test('nothing in the frame moves by itself for more than 5 seconds', async ({
    page,
}) => {
    await openReady(page, FRAME_PAGE);
    const moving = () =>
        page.evaluate(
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
    await expect
        .poll(moving, { timeout: LONGEST_OWN_MOVEMENT_MS + SPARE_MS })
        .toEqual([]);
});

test('the page speaks Dutch', async ({ page }) => {
    await page.goto(FRAME_PAGE);
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
});

test('the first Tab shows the way to the content', async ({ page }) => {
    await page.goto(FRAME_PAGE);
    await page.keyboard.press('Tab');
    const link = page.getByRole('link', { name: 'Naar inhoud' });
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#content$/);
});

test('no ring shows on what gets the focus by itself after a click', async ({
    page,
}) => {
    await openFilters(page);
    const focused = page.getByRole('dialog').locator(':focus');
    await expect(focused.or(page.locator('[role=dialog]:focus'))).toHaveCSS(
        'outline-style',
        'none',
    );
});

for (const address of PAGES_WITH_ROWS) {
    test(`every row that slides on ${address} has buttons for a step`, async ({
        page,
    }) => {
        await page.goto(address);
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
                            [...row.querySelectorAll('button')].filter(
                                (button) =>
                                    !track.contains(button) &&
                                    button.checkVisibility(),
                            ).length < 2
                        );
                    })
                    .map((row) => row.outerHTML.slice(0, 120)),
            );
        expect(withoutButtons).toEqual([]);
    });
}

test('every control of the frame that is no line of text is at least 44 by 44 pixels', async ({
    page,
}) => {
    await page.goto(FRAME_PAGE);
    for (const part of FRAME) {
        for (const control of await page
            .locator(part)
            .locator('a[href], button')
            .filter({
                hasNot: page.locator('.link-line'),
                visible: true,
            })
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
