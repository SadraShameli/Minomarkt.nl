import { expect, type Page, test } from '@playwright/test';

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

for (const address of ['/', PAGE, '/catering/', '/afrekenen/']) {
    test(`nothing moves in when ${address} opens`, async ({ page }) => {
        await page.goto(address, { waitUntil: 'commit' });
        await expect(page.getByRole('main')).toBeVisible();
        expect(await movementsIn(page)).toBe(0);
        await expectAllVisible(page);
    });
}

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
