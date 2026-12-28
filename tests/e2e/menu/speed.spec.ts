import type { Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openWindow, OrderSteps } from './order-steps.ts';
import { dishPage } from './shop-data.ts';

const PHONE_WIDTH = 801;
const SLOWER_COMPUTER = 4;
const GOOD = { largestPaintMs: 2500, movedLayout: 0.1, pressMs: 200 };
const LANDING_ROOM = 100;
const EARLY_PHOTOS = 4;
const CATEGORY = '[data-menu-category]';

const PAGES = {
    'the dish page': null,
    'the home page': '/',
    'the menu card': '/menu/',
    'the order page': '/producten/',
} as const;

interface Measured {
    largestPaintMs: number;
    movedLayout: number;
    pressMs: number;
}

declare global {
    interface Window {
        measured: Measured;
    }
}

async function followSpeed(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const measured = { largestPaintMs: 0, movedLayout: 0, pressMs: 0 };
        Reflect.set(window, 'measured', measured);
        const follow = (
            type: string,
            note: (entry: PerformanceEntry) => void,
        ): void => {
            new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    note(entry);
                }
            }).observe({ buffered: true, type });
        };
        follow('largest-contentful-paint', ({ startTime }) => {
            measured.largestPaintMs = startTime;
        });
        follow('layout-shift', (entry) => {
            const { hadRecentInput, value } = entry as PerformanceEntry & {
                hadRecentInput: boolean;
                value: number;
            };
            measured.movedLayout += hadRecentInput ? 0 : value;
        });
        follow('event', ({ duration }) => {
            measured.pressMs = Math.max(measured.pressMs, duration);
        });
    });
}

function readSpeed(page: Page): Promise<Measured> {
    return page.evaluate(() => window.measured);
}

async function scrollThrough(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const step = window.innerHeight * 0.8;
        for (
            let top = 0;
            top < document.documentElement.scrollHeight;
            top += step
        ) {
            window.scrollTo({ behavior: 'instant', top });
            await new Promise((resolve) => {
                setTimeout(resolve, 120);
            });
        }
    });
}

function followScripts(page: Page): Set<string> {
    const scripts = new Set<string>();
    page.on('request', (request) => {
        if (request.resourceType() === 'script') {
            scripts.add(request.url());
        }
    });
    return scripts;
}

test.beforeEach(({ viewport }) => {
    test.skip(
        (viewport?.width ?? 0) >= PHONE_WIDTH,
        'The speed counts on a phone.',
    );
});

async function addressOf(
    menu: FoundMenu,
    known: string | null,
): Promise<string> {
    return known ?? dishPage((await menu.dishWithChoice()).dish);
}

for (const [name, known] of Object.entries(PAGES)) {
    test(`${name} hurries at most one photo, which can be seen`, async ({
        menu,
        page,
    }) => {
        await page.goto(await addressOf(menu, known));
        const main = page.getByRole('main');
        const first = main.locator('img[fetchpriority=high]');
        expect(await first.count()).toBeLessThanOrEqual(1);
        for (const photo of await first.all()) {
            await expect(photo).toBeVisible();
        }
        const early = main.locator(
            'img:not([fetchpriority=high]):not([loading=lazy])',
        );
        expect(await early.count()).toBeLessThan(EARLY_PHOTOS);
    });

    test(`${name} is good on the three measures`, async ({
        browserName,
        menu,
        page,
    }) => {
        test.skip(
            browserName !== 'chromium',
            'Only Chromium reports all three measures.',
        );
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setCPUThrottlingRate', {
            rate: SLOWER_COMPUTER,
        });
        await followSpeed(page);
        await page.goto(await addressOf(menu, known), {
            waitUntil: 'networkidle',
        });
        const { largestPaintMs } = await readSpeed(page);
        expect(largestPaintMs).toBeGreaterThan(0);
        expect(largestPaintMs).toBeLessThanOrEqual(GOOD.largestPaintMs);
        await scrollThrough(page);
        await page.evaluate(() => {
            window.scrollTo({ behavior: 'instant', top: 0 });
        });
        await page
            .getByRole('banner')
            .getByRole('button', { exact: true, name: 'Menu' })
            .click();
        await expect(openWindow(page)).toBeVisible();
        const { movedLayout, pressMs } = await readSpeed(page);
        expect(movedLayout).toBeLessThanOrEqual(GOOD.movedLayout);
        expect(pressMs).toBeLessThanOrEqual(GOOD.pressMs);
    });
}

test('the window is loaded when a dish is ordered', async ({ menu, page }) => {
    const scripts = followScripts(page);
    const steps = new OrderSteps(page);
    await page.goto(dishPage((await menu.dishWithChoice()).dish), {
        waitUntil: 'networkidle',
    });
    const before = scripts.size;
    await steps.orderButton().click();
    await steps.isReady();
    expect(scripts.size).toBeGreaterThan(before);
});

test('the filters are loaded when they are opened', async ({ page }) => {
    const scripts = followScripts(page);
    await page.goto('/producten/', { waitUntil: 'networkidle' });
    const before = scripts.size;
    await page
        .getByRole('navigation', { name: 'Categorie, filters en zoeken' })
        .getByRole('button', { name: /^Filter/ })
        .click();
    await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    expect(scripts.size).toBeGreaterThan(before);
});

test('the review form is loaded when it comes near', async ({ menu, page }) => {
    const scripts = followScripts(page);
    await page.goto(dishPage((await menu.dishWithChoice()).dish), {
        waitUntil: 'networkidle',
    });
    const form = page.getByRole('form', { name: 'Schrijf een beoordeling' });
    await expect(form).toHaveCount(0);
    const before = scripts.size;
    await page.locator('#reviews').evaluate((reviews) => {
        reviews.scrollIntoView({ behavior: 'instant' });
    });
    await expect(form).toBeAttached();
    expect(scripts.size).toBeGreaterThan(before);
});

test('categories far below wait, and a link still lands on them', async ({
    page,
}) => {
    await page.goto('/menu/');
    const last = page.locator(CATEGORY).last();
    await expect(last.locator('ul').last()).toHaveCSS(
        'content-visibility',
        'auto',
    );
    const anchor = await last.getAttribute('id');
    await page.goto('about:blank');
    await page.goto(`/menu/#${anchor ?? ''}`);
    await expect
        .poll(() =>
            last.evaluate((category) => {
                const landing = Number(
                    getComputedStyle(category).scrollMarginTop.replace(
                        'px',
                        '',
                    ),
                );
                const { top } = category.getBoundingClientRect();
                const lowest =
                    document.documentElement.scrollHeight -
                    innerHeight -
                    scrollY;
                return lowest < 1 ? 0 : Math.abs(top - landing);
            }),
        )
        .toBeLessThan(LANDING_ROOM);
});
