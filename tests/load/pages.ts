import { parseArgs } from 'node:util';

import { type Browser, chromium, type Cookie, devices } from '@playwright/test';

interface Sample {
    readonly bytes: number;
    readonly cache: string;
    readonly firstMs: number;
    readonly status: number;
    readonly wholeMs: number;
}

interface Look {
    readonly firstMs: number;
    readonly lcpMs: number;
    readonly wholeMs: number;
}

const LONGEST_WAIT_MS = 30_000;
const WARM_LOOKS = 5;
const TIMES_SLOWER_THAN_THIS_COMPUTER = 4;
const NO_LARGER_PAINT_MS = 1000;
const PRIVATE_ADDRESSES = [
    '/winkelmandje/',
    '/afrekenen/',
    '/account/',
    '/zoeken/',
];

const { values } = parseArgs({
    options: {
        all: { default: false, type: 'boolean' },
        only: { default: '', type: 'string' },
        rounds: { default: '10', type: 'string' },
        together: { default: '1', type: 'string' },
    },
});

const rounds = Number(values.rounds);
const together = Number(values.together);

if (process.env.SHOP_MODE === 'live') {
    throw new Error('The pages of the live shop are never measured like this.');
}

const { SITE_ADDRESS: site = '' } = process.env;
if (site === '') {
    throw new Error('SITE_ADDRESS is missing. Copy .env.example to .env.');
}

async function readSitemap(): Promise<string[]> {
    const response = await fetch(new URL('/sitemap.xml', site));
    if (!response.ok) {
        throw new Error(`The sitemap gave status ${response.status}.`);
    }
    const text = await response.text();
    return [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
        ([, address = '']) => new URL(address).pathname,
    );
}

function onePerKind(addresses: readonly string[]): string[] {
    const kindOf = (address: string): string => {
        const parts = address.split('/').filter(Boolean);
        return parts.length > 1 ? `${parts[0]}/*` : address;
    };
    return [...Map.groupBy(addresses, kindOf).values()].flatMap(
        ([first]) => first ?? [],
    );
}

async function orderOneDish(
    browser: Browser,
    addresses: readonly string[],
): Promise<Cookie[]> {
    const context = await browser.newContext({ locale: 'nl-NL' });
    try {
        const page = await context.newPage();
        for (const address of addresses) {
            await page.goto(new URL(address, site).href);
            const direct = page
                .locator('main form button[type=submit]')
                .filter({ hasText: 'Bestellen', visible: true })
                .first();
            if ((await direct.count()) === 0) {
                continue;
            }
            await direct.click();
            await page.waitForFunction(() =>
                document.cookie.includes('mino_cart_size='),
            );
            return await context.cookies();
        }
        throw new Error('No dish can be ordered without a choice.');
    } finally {
        await context.close();
    }
}

function readTimes(quietMs: number): Promise<Look> {
    return new Promise((resolve) => {
        const [opened] = performance.getEntriesByType('navigation');
        const times =
            opened instanceof PerformanceNavigationTiming ? opened : null;
        let lcpMs = 0;
        const finish = (): void => {
            resolve({
                firstMs: times?.responseStart ?? 0,
                lcpMs,
                wholeMs: times?.responseEnd ?? 0,
            });
        };
        let timer = window.setTimeout(finish, quietMs);
        new PerformanceObserver((list) => {
            lcpMs = list.getEntries().at(-1)?.startTime ?? lcpMs;
            window.clearTimeout(timer);
            timer = window.setTimeout(finish, quietMs);
        }).observe({ buffered: true, type: 'largest-contentful-paint' });
    });
}

async function look(
    browser: Browser,
    address: string,
    cookies: readonly Cookie[],
): Promise<Look> {
    const context = await browser.newContext({
        ...devices['Pixel 7'],
        locale: 'nl-NL',
    });
    try {
        await context.addCookies([...cookies]);
        const page = await context.newPage();
        const chrome = await context.newCDPSession(page);
        await chrome.send('Emulation.setCPUThrottlingRate', {
            rate: TIMES_SLOWER_THAN_THIS_COMPUTER,
        });
        await page.goto(new URL(address, site).href);
        return await page.evaluate(readTimes, NO_LARGER_PAINT_MS);
    } finally {
        await context.close();
    }
}

function cacheOf({ headers }: Response): string {
    return headers.has('x-nextjs-postponed')
        ? 'in parts'
        : (headers.get('x-nextjs-cache') ?? '-');
}

async function ask(address: string, cookie: string): Promise<Sample> {
    const start = performance.now();
    const response = await fetch(new URL(address, site), {
        headers: { accept: 'text/html', cookie },
        redirect: 'manual',
        signal: AbortSignal.timeout(LONGEST_WAIT_MS),
    });
    const firstMs = performance.now() - start;
    const { byteLength } = await response.arrayBuffer();
    return {
        bytes: byteLength,
        cache: cacheOf(response),
        firstMs,
        status: response.status,
        wholeMs: performance.now() - start,
    };
}

async function askOften(address: string, cookie: string): Promise<Sample[]> {
    const samples: Sample[] = [];
    for (let done = 0; done < rounds; done += together) {
        const left = Math.min(together, rounds - done);
        samples.push(
            ...(await Promise.all(
                Array.from({ length: left }, () => ask(address, cookie)),
            )),
        );
    }
    return samples;
}

function shareBelow(times: readonly number[], share: number): number {
    const sorted = times.toSorted((one, other) => one - other);
    const place = Math.ceil(sorted.length * share) - 1;
    return Math.round(sorted[Math.max(0, place)] ?? 0);
}

function shown(values: readonly (number | string)[]): string {
    return [...new Set(values)].join(' ');
}

function rowOf(
    address: string,
    cold: Look,
    samples: readonly Sample[],
    looks: readonly Look[],
) {
    const whole = samples.map(({ wholeMs }) => wholeMs);
    return {
        address,
        status: shown(samples.map(({ status }) => status)),
        cache: shown(samples.map(({ cache }) => cache)),
        coldFirst: Math.round(cold.firstMs),
        cold: Math.round(cold.wholeMs),
        coldLCP: Math.round(cold.lcpMs),
        first: shareBelow(
            samples.map(({ firstMs }) => firstMs),
            0.5,
        ),
        median: shareBelow(whole, 0.5),
        p95: shareBelow(whole, 0.95),
        LCP: shareBelow(
            looks.map(({ lcpMs }) => lcpMs),
            0.5,
        ),
        kB: Math.round((samples[0]?.bytes ?? 0) / 1000),
    };
}

const phone = await chromium.launch();
try {
    const isAsked = (address: string): boolean => address.includes(values.only);
    const listed = await readSitemap();
    const colds = new Map<string, Look>();
    for (const address of (values.all ? listed : onePerKind(listed)).filter(
        isAsked,
    )) {
        colds.set(address, await look(phone, address, []));
    }

    const cookies = await orderOneDish(
        phone,
        listed.filter((address) => address.startsWith('/gerecht/')),
    );
    for (const address of PRIVATE_ADDRESSES.filter(isAsked)) {
        colds.set(address, await look(phone, address, cookies));
    }

    const cookie = cookies
        .map(({ name, value }) => `${name}=${value}`)
        .join('; ');
    const rows: ReturnType<typeof rowOf>[] = [];
    for (const [address, cold] of colds) {
        const samples = await askOften(address, cookie);
        const looks: Look[] = [];
        while (looks.length < WARM_LOOKS) {
            looks.push(await look(phone, address, cookies));
        }
        rows.push(rowOf(address, cold, samples, looks));
    }
    console.table(rows.toSorted((one, other) => other.median - one.median));
} finally {
    await phone.close();
}
