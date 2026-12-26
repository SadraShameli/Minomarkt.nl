import { setTimeout as sleep } from 'node:timers/promises';

import { ShopMode } from '@minomarkt/shared/mode';
import puppeteer, {
    type Cookie,
    type HTTPRequest,
    type Page,
} from 'puppeteer-core';
import { z } from 'zod';

import {
    addDishWithChoice,
    CheckProblem,
    emptyCart,
    hasDishInCart,
} from './cart.ts';

const LONGEST_STEP = 20_000;
const LONGEST_VISIT = 100_000;
const LONGEST_REPORT = 10_000;
const TIME_BETWEEN_VISITS = 2 * 60_000;
const COMPUTER_SCREEN = { height: 900, width: 1280 };
const INLINE_ADDRESS = /^(?:about|blob|data):/;

const ORDERING_OFF = 'Online bestellen staat op dit moment uit.';
const OPENS_AGAIN = 'Je kunt weer bestellen vanaf';
const NO_TIMES = 'Er zijn nu geen afhaaltijden.';

const CHECKOUT_FORM = 'form[aria-label="Afrekenen"]';
const CHECKOUT_PARTS = [
    'input[autocomplete="given-name"], input[name="firstName"]',
    'input[type="tel"]',
    '[role="radiogroup"]',
    'button[type="submit"]',
];

const EVERYTHING_REFUSED = { name: 'mino_consent', value: '1' };

export const Expected = {
    Closed: 'closed',
    Open: 'open',
} as const;

export type Expected = (typeof Expected)[keyof typeof Expected];

export const Part = {
    Browser: 'browser',
    Cart: 'cart',
    Checkout: 'checkout',
    Home: 'home page',
    Menu: 'menu',
    Mode: 'mode',
} as const;

export type Part = (typeof Part)[keyof typeof Part];

const FAILED_IN_DUTCH: Readonly<Record<Part, string>> = {
    [Part.Browser]: 'De controle zelf werkt niet',
    [Part.Cart]: 'Het winkelmandje werkt niet',
    [Part.Checkout]: 'Afrekenen werkt niet',
    [Part.Home]: 'De startpagina werkt niet',
    [Part.Menu]: 'De bestelpagina werkt niet',
    [Part.Mode]: 'De winkel staat in de verkeerde stand',
};

const webAddress = z.url({ protocol: /^https?$/ });

const settingsSchema = z.object({
    CHROMIUM_PATH: z.string().optional(),
    SHOP_CHECK_ADDRESS: webAddress,
    SHOP_CHECK_EXPECTS: z.enum(Expected).default(Expected.Open),
    SHOP_CHECK_MODE: z.enum(ShopMode).default(ShopMode.Live),
    SHOP_CHECK_PUSH: webAddress.optional(),
    SHOP_CHECK_SERVER: z
        .string()
        .regex(/^[\w.:[\]-]+$/)
        .optional(),
});

export type CheckSettings = z.infer<typeof settingsSchema>;

interface Visit {
    readonly cookies: Cookie[];
    readonly failed: Part | null;
    readonly reason: string;
}

function readSettings(): CheckSettings {
    const filled = Object.fromEntries(
        Object.entries(process.env).filter(([, value]) => value !== ''),
    );
    const result = settingsSchema.safeParse(filled);
    if (!result.success) {
        const names = new Set(
            result.error.issues.map(({ path }) => path.join('.')),
        );
        throw new Error(`Missing or wrong settings: ${[...names].join(', ')}`);
    }
    return result.data;
}

function launch({
    CHROMIUM_PATH,
    SHOP_CHECK_ADDRESS,
    SHOP_CHECK_MODE,
    SHOP_CHECK_SERVER,
}: CheckSettings) {
    const { hostname } = new URL(SHOP_CHECK_ADDRESS);
    return puppeteer.launch({
        ...(CHROMIUM_PATH
            ? { executablePath: CHROMIUM_PATH }
            : { channel: 'chrome' }),
        acceptInsecureCerts: SHOP_CHECK_MODE === ShopMode.Local,
        args: [
            '--disable-background-networking',
            '--disable-features=Prerender2',
            '--lang=nl-NL',
            ...(SHOP_CHECK_SERVER
                ? [`--host-resolver-rules=MAP ${hostname} ${SHOP_CHECK_SERVER}`]
                : []),
            ...(process.platform === 'linux'
                ? ['--disable-dev-shm-usage', '--no-sandbox']
                : []),
        ],
        env: {
            HOME: process.env.HOME,
            PATH: process.env.PATH,
            TMPDIR: process.env.TMPDIR,
            TZ: 'Europe/Amsterdam',
        },
        headless: true,
        pipe: true,
    });
}

async function answerRequest(
    request: HTTPRequest,
    origin: string,
): Promise<void> {
    const isOwn =
        INLINE_ADDRESS.test(request.url()) ||
        URL.parse(request.url())?.origin === origin;
    await (isOwn ? request.continue() : request.abort('blockedbyclient'));
}

async function open(page: Page, path: string, shop: URL): Promise<Headers> {
    const answer = await page.goto(new URL(path, shop).href, {
        waitUntil: 'domcontentloaded',
    });
    if (!answer?.ok()) {
        throw new CheckProblem('The page does not open');
    }
    return new Headers(answer.headers());
}

async function says(page: Page, text: string): Promise<boolean> {
    return page.evaluate(
        (wanted) =>
            (document.body.textContent ?? '')
                .replaceAll(/\s+/g, ' ')
                .includes(wanted),
        text,
    );
}

function requireMode(headers: Headers, mode: ShopMode): void {
    const isHidden = headers.get('x-robots-tag')?.includes('noindex') ?? false;
    if (isHidden === (mode === ShopMode.Live)) {
        throw new CheckProblem('The shop runs in another mode');
    }
}

async function requireCheckout(page: Page, shop: URL): Promise<void> {
    await open(page, '/afrekenen/', shop);
    if ((await says(page, ORDERING_OFF)) || (await says(page, NO_TIMES))) {
        return;
    }
    const form = await page.waitForSelector(CHECKOUT_FORM);
    for (const part of CHECKOUT_PARTS) {
        if ((await form?.$(part)) == null) {
            throw new CheckProblem('The form of the checkout is not whole');
        }
    }
    const times = await page.$$eval(
        `${CHECKOUT_FORM} select option:not([disabled])`,
        (options) => options.length,
    );
    if (times === 0) {
        throw new CheckProblem('The checkout has no times');
    }
}

async function walk(
    page: Page,
    settings: CheckSettings,
    begin: (part: Part) => void,
): Promise<void> {
    const shop = new URL(settings.SHOP_CHECK_ADDRESS);
    begin(Part.Home);
    const headers = await open(page, '/', shop);
    begin(Part.Mode);
    requireMode(headers, settings.SHOP_CHECK_MODE);
    begin(Part.Menu);
    await open(page, '/producten/', shop);
    const isOff = await says(page, ORDERING_OFF);
    if (settings.SHOP_CHECK_EXPECTS === Expected.Closed) {
        if (!isOff || !(await says(page, OPENS_AGAIN))) {
            throw new CheckProblem('Ordering is not off with a time of opening');
        }
        begin(Part.Cart);
        await open(page, '/cart/', shop);
        begin(Part.Checkout);
        await open(page, '/afrekenen/', shop);
        return;
    }
    if (isOff) {
        return;
    }
    begin(Part.Cart);
    if (await hasDishInCart(page)) {
        await emptyCart(page, shop);
        await open(page, '/producten/', shop);
    }
    await addDishWithChoice(page);
    begin(Part.Checkout);
    await requireCheckout(page, shop);
    begin(Part.Cart);
    await emptyCart(page, shop);
}

export async function visit(
    settings: CheckSettings,
    kept: readonly Cookie[],
): Promise<Visit> {
    const shop = new URL(settings.SHOP_CHECK_ADDRESS);
    let part: Part = Part.Browser;
    let cookies = [...kept];
    let browser: Awaited<ReturnType<typeof launch>> | null = null;
    const tooLong = setTimeout(() => {
        browser?.process()?.kill('SIGKILL');
    }, LONGEST_VISIT);
    try {
        browser = await launch(settings);
        const context = browser.defaultBrowserContext();
        await context.setCookie(...kept, {
            ...EVERYTHING_REFUSED,
            domain: shop.hostname,
            path: '/',
            secure: shop.protocol === 'https:',
        });
        const page = await context.newPage();
        page.setDefaultTimeout(LONGEST_STEP);
        await page.setViewport(COMPUTER_SCREEN);
        await page.setRequestInterception(true);
        page.on('request', (request) => {
            answerRequest(request, shop.origin).catch(() => undefined);
        });
        try {
            await walk(page, settings, (next) => {
                part = next;
            });
            return {
                cookies: await context.cookies(),
                failed: null,
                reason: '',
            };
        } finally {
            cookies = await context.cookies().catch(() => cookies);
        }
    } catch (error) {
        const reason =
            error instanceof CheckProblem
                ? error.message
                : 'No answer in time, or not what was expected';
        return { cookies, failed: part, reason };
    } finally {
        clearTimeout(tooLong);
        await browser?.close().catch(() => undefined);
    }
}

async function report(
    push: string | undefined,
    failed: Part | null,
    milliseconds: number,
): Promise<void> {
    if (push === undefined) {
        return;
    }
    const address = new URL(push);
    address.searchParams.set('status', failed === null ? 'up' : 'down');
    address.searchParams.set(
        'msg',
        failed === null ? 'OK' : FAILED_IN_DUTCH[failed],
    );
    address.searchParams.set('ping', String(milliseconds));
    try {
        const answer = await fetch(address, {
            signal: AbortSignal.timeout(LONGEST_REPORT),
        });
        if (!answer.ok) {
            throw new Error('The report was refused');
        }
    } catch {
        console.error('Uptime Kuma did not take the report');
    }
}

function tell({ failed, reason }: Visit): void {
    console.log(
        failed === null
            ? 'The shop is good'
            : `Not good: ${failed}. ${reason}`,
    );
}

if (import.meta.main) {
    const settings = readSettings();
    if (process.argv.includes('--once')) {
        const done = await visit(settings, []);
        tell(done);
        process.exitCode = done.failed === null ? 0 : 1;
    } else {
        let cookies: Cookie[] = [];
        for (;;) {
            const startedAt = Date.now();
            const done = await visit(settings, cookies);
            cookies = done.cookies;
            tell(done);
            const milliseconds = Date.now() - startedAt;
            await report(settings.SHOP_CHECK_PUSH, done.failed, milliseconds);
            await sleep(Math.max(0, TIME_BETWEEN_VISITS - milliseconds));
        }
    }
}
