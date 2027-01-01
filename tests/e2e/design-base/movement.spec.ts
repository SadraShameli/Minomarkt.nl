import { expect, type Page, test } from '@playwright/test';

import { isDrawn, openReady } from '../fixtures/ready.ts';

const PAGE = '/contact/';

async function expectAllVisible(page: Page): Promise<void> {
    const parts = await page.getByRole('main').getByRole('heading').all();
    expect(parts.length).toBeGreaterThan(0);
    for (const part of parts) {
        await expect(part).toHaveCSS('opacity', '1');
    }
}

function movementsIn(page: Page): Promise<number> {
    return page
        .getByRole('main')
        .evaluate((main) => main.getAnimations({ subtree: true }).length);
}

async function noteMovements(page: Page): Promise<void> {
    await page.addInitScript((photo) => {
        const moved: string[] = [];
        const note = (part: EventTarget | null): void => {
            if (
                part instanceof Element &&
                part.closest('main') &&
                !part.matches(photo)
            ) {
                moved.push(part.outerHTML.slice(0, 200));
            }
        };
        document.addEventListener('animationstart', ({ target }) =>
            note(target),
        );
        document.addEventListener('transitionrun', ({ target }) =>
            note(target),
        );
        const animate: unknown = Reflect.get(Element.prototype, 'animate');
        Element.prototype.animate = function noted(...how) {
            note(this);
            return Reflect.apply(animate as Element['animate'], this, how);
        };
        Reflect.set(window, 'moved', moved);
    }, 'img');
}

test.describe('with movement', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    for (const address of ['/', PAGE, '/catering/', '/afrekenen/']) {
        test(`nothing moves in when ${address} opens`, async ({ page }) => {
            await noteMovements(page);
            await openReady(page, address);
            await page.waitForLoadState('load');
            await isDrawn(page);
            expect(
                await page.evaluate((): unknown =>
                    Reflect.get(window, 'moved'),
                ),
            ).toEqual([]);
            await expectAllVisible(page);
        });
    }
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('everything stands there', async ({ page }) => {
        await page.goto(PAGE);
        await expectAllVisible(page);
    });
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('everything stands there and nothing moves', async ({ page }) => {
        await page.goto(PAGE);
        await expectAllVisible(page);
        expect(await movementsIn(page)).toBe(0);
    });

    test('a movement tells its end at once, and a spinner turns on', async ({
        page,
    }) => {
        await page.goto(PAGE);
        const turns = await page.evaluate(async () => {
            const part = document.createElement('div');
            const endOf = (name: 'animationend' | 'transitionend') =>
                new Promise((resolve) => {
                    part.addEventListener(name, resolve, { once: true });
                });
            part.className = 'transition-opacity';
            document.body.append(part);
            part.getBoundingClientRect();
            const faded = endOf('transitionend');
            part.style.opacity = '0';
            await faded;
            const turned = endOf('animationend');
            part.style.animation = 'spin 60s infinite';
            await turned;
            part.dataset.slot = 'spinner';
            return getComputedStyle(part).animationIterationCount;
        });
        expect(turns).toBe('infinite');
    });
});
