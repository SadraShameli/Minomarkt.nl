import type { Page } from '@playwright/test';

import { expectAccessible, walkWithTab } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { readKindsOfPage } from '../languages/in-language.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { readPublicPages } from './page-addresses.ts';

const FAILED_LOAD = 'Failed to load resource';

const LONGEST_MS = 900_000;

function collectFaults(page: Page): string[] {
    const faults: string[] = [];
    page.on('pageerror', ({ message }) => {
        faults.push(message);
    });
    page.on('console', (message) => {
        if (
            message.type() === 'error' &&
            !message.text().startsWith(FAILED_LOAD)
        ) {
            faults.push(message.text());
        }
    });
    page.on('response', (response) => {
        if (response.status() >= 500) {
            faults.push(`${response.status()} ${response.url()}`);
        }
    });
    return faults;
}

async function scrollDown(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const frame = () =>
            new Promise((resolve) => {
                requestAnimationFrame(resolve);
            });
        for (
            let top = 0;
            top < document.documentElement.scrollHeight;
            top += innerHeight / 2
        ) {
            scrollTo({ behavior: 'instant', top });
            await frame();
        }
        scrollTo({ behavior: 'instant', top: 0 });
        await frame();
    });
}

declare global {
    interface Window {
        isWatched?: boolean;
        topsOfPressables?: Map<Element, number[]>;
    }
}

const PRESSABLE =
    'main :is(:any-link, button, input, label, select, summary, textarea):not(:is(h1, h2) *)';
const WATCHED_MS = 2000;
const MOST_MOVEMENT = 3;

async function followPressables(page: Page): Promise<void> {
    await page.addInitScript(
        ({ pressable, watched }) => {
            const tops = new Map<Element, number[]>();
            const start = performance.now();
            const look = (): void => {
                for (const part of document.querySelectorAll(pressable)) {
                    const { height, top } = part.getBoundingClientRect();
                    if (height > 0 && top < innerHeight) {
                        tops.set(part, [...(tops.get(part) ?? []), top]);
                    }
                }
                if (performance.now() - start < watched) {
                    requestAnimationFrame(look);
                } else {
                    Reflect.set(window, 'isWatched', true);
                }
            };
            requestAnimationFrame(look);
            Reflect.set(window, 'topsOfPressables', tops);
        },
        { pressable: PRESSABLE, watched: WATCHED_MS },
    );
}

function slidingParts(page: Page): Promise<string[]> {
    return page.evaluate((most) => {
        const tops = window.topsOfPressables;
        return tops === undefined
            ? ['nothing was watched']
            : [...tops].flatMap(([part, places]) =>
                  part.isConnected &&
                  Math.max(...places) - Math.min(...places) > most
                      ? [part.outerHTML.slice(0, 200)]
                      : [],
              );
    }, MOST_MOVEMENT);
}

test.beforeEach(() => {
    test.setTimeout(LONGEST_MS);
});

test('nothing that can be pressed slides in at the start', async ({
    page,
    pages,
}) => {
    await followPressables(page);
    for (const { address, name } of await readPublicPages(pages)) {
        await test.step(name, async () => {
            await page.goto(address, { waitUntil: 'commit' });
            await page.waitForFunction(() => window.isWatched);
            expect.soft(await slidingParts(page), name).toEqual([]);
        });
    }
});

test.describe('without scripts and without style', () => {
    test.use({
        javaScriptEnabled: false,
        viewport: { height: 844, width: 390 },
    });

    test('no drawing is wider than the screen', async ({ page, pages }) => {
        await page.route(/\.css(?:\?|$)/, (route) => route.abort());
        for (const { address, name } of await readPublicPages(pages)) {
            await test.step(name, async () => {
                await page.goto(address);
                const widths = await page
                    .locator('svg')
                    .evaluateAll((drawings) =>
                        drawings.map(
                            (drawing) => drawing.getBoundingClientRect().right,
                        ),
                    );
                expect
                    .soft(Math.max(0, ...widths), name)
                    .toBeLessThanOrEqual(390);
            });
        }
    });
});

test('a page of every kind opens whole and without faults', async ({
    menu,
    page,
    pages,
}) => {
    const faults = collectFaults(page);
    for (const { address, name, status } of await readKindsOfPage(
        menu,
        pages,
    )) {
        await test.step(name, async () => {
            const answer = await page.goto(address);
            expect.soft(answer?.status(), name).toBe(status);
            await expect
                .soft(page.getByRole('heading', { level: 1 }), name)
                .toHaveCount(1);
            await scrollDown(page);
            const extra = await page.evaluate(
                () => document.documentElement.scrollWidth - innerWidth,
            );
            expect.soft(extra, `${name} fits`).toBeLessThanOrEqual(0);
            expect.soft(faults.splice(0), name).toEqual([]);
        });
    }
});

test.describe('for everybody', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('a page of every kind has no accessibility faults', async ({
        menu,
        page,
        pages,
    }) => {
        for (const { address, name } of await readKindsOfPage(
            menu,
            pages,
        )) {
            await test.step(name, async () => {
                await page.goto(address);
                await scrollDown(page);
                await expectAccessible(page);
            });
        }
    });

    test('a page of every kind can be walked with Tab', async ({
        context,
        menu,
        page,
        pages,
    }) => {
        await chooseBefore(context, NOTHING);
        for (const { address, name } of await readKindsOfPage(
            menu,
            pages,
        )) {
            await test.step(name, async () => {
                await page.goto(address);
                await walkWithTab(page);
            });
        }
    });
});

test('every link inside the shop works', async ({ page, pages, request }) => {
    const found = new Map<string, string>();
    for (const { address } of await readPublicPages(pages)) {
        await page.goto(address);
        const links = await page.locator('a[href]').evaluateAll((parts) =>
            parts
                .map((part) => new URL((part as HTMLAnchorElement).href))
                .filter(({ origin }) => origin === location.origin)
                .map(({ pathname, search }) => `${pathname}${search}`),
        );
        for (const link of links) {
            found.set(link, found.get(link) ?? address);
        }
        const lost = await page
            .locator('a[href^="#"]')
            .evaluateAll((parts) =>
                parts
                    .map((part) => part.getAttribute('href') ?? '')
                    .filter(
                        (href) =>
                            href.length > 1 &&
                            document.querySelector(
                                `#${CSS.escape(decodeURIComponent(href.slice(1)))}`,
                            ) === null,
                    ),
            );
        expect(lost, `places on ${address}`).toEqual([]);
    }
    const broken: string[] = [];
    for (const [link, from] of found) {
        const answer = await request.get(link);
        if (answer.status() >= 400) {
            broken.push(`${from} -> ${link} (${answer.status()})`);
        }
    }
    expect(broken).toEqual([]);
});
