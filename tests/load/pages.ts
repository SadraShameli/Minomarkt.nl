import { parseArgs } from 'node:util';

import { chromium } from '@playwright/test';

interface Sample {
    readonly bytes: number;
    readonly firstMs: number;
    readonly status: number;
    readonly wholeMs: number;
}

const LONGEST_WAIT_MS = 30_000;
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

async function orderOneDish(addresses: readonly string[]): Promise<string> {
    const browser = await chromium.launch();
    try {
        const context = await browser.newContext({ locale: 'nl-NL' });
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
            return (await context.cookies())
                .map(({ name, value }) => `${name}=${value}`)
                .join('; ');
        }
        throw new Error('No dish can be ordered without a choice.');
    } finally {
        await browser.close();
    }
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

function rowOf(address: string, cold: Sample, samples: readonly Sample[]) {
    const whole = samples.map(({ wholeMs }) => wholeMs);
    return {
        address,
        status: [...new Set(samples.map(({ status }) => status))].join(' '),
        cold: Math.round(cold.wholeMs),
        first: shareBelow(
            samples.map(({ firstMs }) => firstMs),
            0.5,
        ),
        median: shareBelow(whole, 0.5),
        p95: shareBelow(whole, 0.95),
        kB: Math.round(cold.bytes / 1000),
    };
}

const listed = await readSitemap();
const cookie = await orderOneDish(
    listed.filter((address) => address.startsWith('/gerecht/')),
);
const asked = [
    ...(values.all ? listed : onePerKind(listed)),
    ...PRIVATE_ADDRESSES,
].filter((address) => address.includes(values.only));

const rows: ReturnType<typeof rowOf>[] = [];
for (const address of asked) {
    const cold = await ask(address, cookie);
    rows.push(rowOf(address, cold, await askOften(address, cookie)));
}
console.table(rows.toSorted((one, other) => other.median - one.median));
