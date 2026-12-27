import { cpus } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';

import {
    type Browser,
    type BrowserContext,
    chromium,
    devices,
    type Page,
} from '@playwright/test';

import { middleOf } from './compare.ts';
import { PageName, type Reading, type Session, Visit } from './shapes.ts';

const VISITS = 5;
const REST_MS = 1000;
const SETTLED_MS = 3000;
const LONGEST_LOAD_MS = 60_000;
const SLOWER_COMPUTER = 4;
const LOOK_AT_COMPUTER_MS = 500;
const LEAST_IDLE_SHARE = 0.5;
const LONGEST_WAIT_MS = 5 * 60_000;
const LANGUAGE = 'nl-NL';
const FAST_4G = {
    downloadThroughput: (9 * 1000 * 1000 * 0.9) / 8,
    latency: 165,
    offline: false,
    uploadThroughput: (1.5 * 1000 * 1000 * 0.9) / 8,
} as const;

const NOTES_OF_VISITS = [
    '*://*/*g/collect*',
    '*://*/ccm/*',
    '*://*.clarity.ms/collect*',
    '*://*.doubleclick.net/*',
    '*://*.wpmudev.com/*',
];

export type Addresses = Readonly<Record<PageName, string>>;

interface Noted {
    largestPaintMs: number;
    movedLayout: number;
    pressMs: number;
}

declare global {
    interface Window {
        noted: Noted;
    }
}

function readTimes(): { readonly all: number; readonly idle: number } {
    const times = cpus().map((processor) => processor.times);
    return {
        all: times
            .flatMap((one) => Object.values(one))
            .reduce((sum, time) => sum + time, 0),
        idle: times.reduce((sum, { idle }) => sum + idle, 0),
    };
}

async function readIdleShare(): Promise<number> {
    const before = readTimes();
    await wait(LOOK_AT_COMPUTER_MS);
    const after = readTimes();
    return (after.idle - before.idle) / (after.all - before.all);
}

async function waitForRest(): Promise<void> {
    const end = Date.now() + LONGEST_WAIT_MS;
    while ((await readIdleShare()) < LEAST_IDLE_SHARE) {
        if (Date.now() > end) {
            throw new Error(
                'Deze computer is te druk om snelheid te meten. Stop ander werk en probeer het opnieuw.',
            );
        }
        await wait(REST_MS);
    }
}

function noteSpeed(): void {
    const noted: Noted = { largestPaintMs: 0, movedLayout: 0, pressMs: 0 };
    window.noted = noted;
    const follow = (
        options: PerformanceObserverInit & { durationThreshold?: number },
        note: (entry: PerformanceEntry) => void,
    ): void => {
        new PerformanceObserver((list) => {
            list.getEntries().forEach(note);
        }).observe({ buffered: true, ...options });
    };
    follow({ type: 'largest-contentful-paint' }, ({ startTime }) => {
        noted.largestPaintMs = startTime;
    });
    follow({ type: 'layout-shift' }, (entry) => {
        const { hadRecentInput, value } = entry as PerformanceEntry & {
            hadRecentInput: boolean;
            value: number;
        };
        noted.movedLayout += hadRecentInput ? 0 : value;
    });
    follow({ durationThreshold: 16, type: 'event' }, (entry) => {
        const { duration, interactionId } = entry as PerformanceEntry & {
            interactionId: number;
        };
        if (interactionId > 0) {
            noted.pressMs = Math.max(noted.pressMs, duration);
        }
    });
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
        window.scrollTo({ behavior: 'instant', top: 0 });
    });
}

async function visit(
    context: BrowserContext,
    address: string,
): Promise<Reading> {
    await waitForRest();
    const page = await context.newPage();
    try {
        await page.addInitScript(noteSpeed);
        const session = await context.newCDPSession(page);
        let bytes = 0;
        session.on('Network.loadingFinished', ({ encodedDataLength }) => {
            bytes += encodedDataLength;
        });
        await session.send('Network.enable');
        await session.send('Network.setBlockedURLs', {
            urls: NOTES_OF_VISITS,
        });
        await session.send('Network.emulateNetworkConditions', FAST_4G);
        await session.send('Emulation.setCPUThrottlingRate', {
            rate: SLOWER_COMPUTER,
        });
        const answer = await page.goto(address, {
            timeout: LONGEST_LOAD_MS,
            waitUntil: 'load',
        });
        if (!answer?.ok()) {
            throw new Error(`${address} antwoordt ${answer?.status()}.`);
        }
        await wait(SETTLED_MS);
        const sent = bytes;
        const { firstByteMs, largestPaintMs } = await page.evaluate(() => {
            const [navigation] =
                performance.getEntriesByType('navigation');
            return {
                firstByteMs:
                    navigation instanceof PerformanceNavigationTiming
                        ? navigation.responseStart
                        : 0,
                largestPaintMs: window.noted.largestPaintMs,
            };
        });
        await scrollThrough(page);
        await page
            .getByRole('banner')
            .getByRole('button', { exact: true, name: 'Menu' })
            .click();
        await wait(REST_MS);
        const { movedLayout, pressMs } = await page.evaluate(
            () => window.noted,
        );
        return {
            bytes: sent,
            firstByteMs,
            largestPaintMs,
            movedLayout,
            pressMs,
        };
    } finally {
        await page.close();
    }
}

async function measureComputer(browser: Browser): Promise<number> {
    const page = await browser.newPage();
    const times: number[] = [];
    for (let turn = 0; turn < VISITS; turn += 1) {
        times.push(
            await page.evaluate(() => {
                const started = performance.now();
                let sum = 0;
                for (let step = 0; step < 100_000_000; step += 1) {
                    sum = (sum + step * 7) % 1_000_003;
                }
                return sum < 0 ? 0 : performance.now() - started;
            }),
        );
    }
    await page.close();
    return middleOf(times);
}

export async function measureShop(
    shop: string,
    addresses: Addresses,
): Promise<Session> {
    await waitForRest();
    const browser = await chromium.launch();
    try {
        const taken = Object.values(PageName).flatMap((page) =>
            Object.values(Visit).map((kind) => ({
                address: addresses[page],
                page,
                readings: [] as Reading[],
                visit: kind,
            })),
        );
        const computerMs = await measureComputer(browser);
        for (let turn = 1; turn <= VISITS; turn += 1) {
            for (const page of Object.values(PageName)) {
                console.log(`  ronde ${turn}: ${addresses[page]}`);
                const context = await browser.newContext({
                    ...devices['Pixel 7'],
                    ignoreHTTPSErrors: true,
                    locale: LANGUAGE,
                });
                for (const row of taken.filter((one) => one.page === page)) {
                    const address = new URL(row.address, shop).href;
                    row.readings.push(await visit(context, address));
                    await wait(REST_MS);
                }
                await context.close();
            }
        }
        return {
            browser: browser.version(),
            computerMs,
            pages: taken,
            takenAt: new Date().toISOString(),
        };
    } finally {
        await browser.close();
    }
}
