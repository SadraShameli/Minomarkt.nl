import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const Source = {
    Links: 'links',
    PrintedCodes: 'printed_codes',
    Redirects: 'redirects',
    SearchConsole: 'search_console',
    Sitemap: 'sitemap',
} as const;

export type Source = (typeof Source)[keyof typeof Source];

export const Answer = {
    Gone: 'gone',
    Moved: 'moved',
    Page: 'page',
} as const;

export type Answer = (typeof Answer)[keyof typeof Answer];

export const REMOVED_BY_OWNER = 'area_page_removed_by_owner';

export interface OldAddress {
    readonly address: string;
    readonly answer: Answer;
    readonly because?: typeof REMOVED_BY_OWNER;
    readonly goesTo?: string;
    readonly isNewAtSwitch?: true;
    readonly sources: readonly Source[];
}

export type KnownAddresses = Readonly<Record<Source, readonly string[]>>;

const PLAN = fileURLToPath(
    new URL('../../../../specs/025-findability/plan.md', import.meta.url),
);
const PRINTED_CODES = fileURLToPath(
    new URL(
        '../../../../content/qr-codes/2026-10-27/qr-codes.csv',
        import.meta.url,
    ),
);
const LIST = fileURLToPath(new URL('addresses.json', import.meta.url));

const ANY_SITE = 'https://shop.example.test';
const CAMPAIGN = /^utm_/;
const SECRET = /key=|token|@|%40/i;
const NOT_PUBLIC =
    /^\/(?:account|admin|afmelden|afrekenen|api|bestelling-ontvangen|cart|internal|mijn-gegevens|staff|voorraadmelding|winkelmail|wp-admin|wp-json)(?:\/|$)/;
const LONG_NUMBER = /\d{4,}/;
const PHOTO = /^\/wp-content\/uploads\//;
const AREA_PAGE = /^\/afhalen\/[^/]+\/$/;
const REDIRECT_ROW = /^\| `(\/[^`]+)` \| `(\/[^`]+)` \|$/gm;

export const RedirectTable = {
    AtSwitch: '### New redirects at the switch',
    Today: '### The 22 redirects of today',
} as const;

export type RedirectTable = (typeof RedirectTable)[keyof typeof RedirectTable];

const LOCATION = /<loc>([^<]+)<\/loc>/g;
const SITEMAP = /\.xml$/;

const LINKS = ['/', '/contact/', '/menu/', '/menu-tv/', '/welkom/'] as const;

const MOST_STEPS = 5;
const AT_ONCE = 3;
const LONGEST_WAIT_MS = 20_000;

export function publicAddress(text: string): string | null {
    if (SECRET.test(text)) {
        throw new Error('An address with a key or a person is in the list.');
    }
    const { pathname, searchParams } = new URL(text, ANY_SITE);
    if (pathname.startsWith('/wp-content/uploads/')) {
        return null;
    }
    if (NOT_PUBLIC.test(pathname) || LONG_NUMBER.test(pathname)) {
        throw new Error(`${pathname} is not a public page.`);
    }
    const campaign = new URLSearchParams(
        [...searchParams].filter(([name]) => name.startsWith('utm_')),
    ).toString();
    return campaign === '' ? pathname : `${pathname}?${campaign}`;
}

export function redirectsIn(
    plan: string,
    title: RedirectTable,
): ReadonlyMap<string, string> {
    const [, part = ''] = plan.split(title);
    const [table = ''] = part.split('\n### ');
    return new Map(
        [...table.matchAll(REDIRECT_ROW)].map(([, from = '', to = '']) => [
            from,
            to,
        ]),
    );
}

export function printedCodesIn(table: string): string[] {
    const [, ...rows] = table.trim().split('\n');
    return rows.map((row) => row.slice(row.indexOf(',') + 1).trim());
}

export function locationsIn(sitemap: string): string[] {
    return [...sitemap.matchAll(LOCATION)].map(([, address = '']) => address);
}

export function joinSources(
    known: KnownAddresses,
): ReadonlyMap<string, readonly Source[]> {
    const joined = new Map<string, Source[]>();
    for (const source of Object.values(Source)) {
        for (const text of known[source]) {
            const address = publicAddress(text);
            if (address === null) {
                continue;
            }
            const sources = joined.get(address) ?? [];
            joined.set(address, [...new Set([...sources, source])]);
        }
    }
    return new Map(
        [...joined].toSorted(([one], [other]) => (one < other ? -1 : 1)),
    );
}

export function describeAnswer(
    address: string,
    sources: readonly Source[],
    goesTo: string | null,
): OldAddress {
    if (goesTo === null) {
        if (!AREA_PAGE.test(address)) {
            throw new Error(`${address} is gone and has no redirect.`);
        }
        return {
            address,
            answer: Answer.Gone,
            because: REMOVED_BY_OWNER,
            sources,
        };
    }
    return goesTo === address
        ? { address, answer: Answer.Page, sources }
        : { address, answer: Answer.Moved, goesTo, sources };
}

export function newAtSwitch(
    address: string,
    sources: readonly Source[],
    end: string | null,
    goesTo: string,
): OldAddress {
    if (end !== null) {
        throw new Error(`${address} is not gone in the old shop.`);
    }
    return {
        address,
        answer: Answer.Moved,
        goesTo,
        isNewAtSwitch: true,
        sources,
    };
}

async function read(site: string, address: string): Promise<Response> {
    return fetch(new URL(address, site), {
        redirect: 'manual',
        signal: AbortSignal.timeout(LONGEST_WAIT_MS),
    });
}

async function readSitemap(site: string, address: string): Promise<string[]> {
    const answer = await read(site, address);
    if (!answer.ok) {
        throw new Error(`The sitemap ${address} answered ${answer.status}.`);
    }
    const locations = locationsIn(await answer.text());
    const below = await Promise.all(
        locations
            .filter((location) => location.endsWith('.xml'))
            .map((location) => readSitemap(site, location)),
    );
    return [
        ...locations.filter((location) => !location.endsWith('.xml')),
        ...below.flat(),
    ];
}

async function findEnd(site: string, address: string): Promise<string | null> {
    let place = address;
    for (let step = 0; step <= MOST_STEPS; step += 1) {
        const answer = await read(site, place);
        await answer.body?.cancel();
        if (answer.status === 404 || answer.status === 410) {
            return null;
        }
        if (answer.ok) {
            return place;
        }
        const next = answer.headers.get('location');
        if (answer.status < 300 || answer.status >= 400 || next === null) {
            throw new Error(`${place} answered ${answer.status}.`);
        }
        const { pathname, search } = new URL(next, new URL(place, site));
        place = `${pathname}${search}`;
    }
    throw new Error(`${address} does not come to an end.`);
}

async function askAll(
    site: string,
    known: ReadonlyMap<string, readonly Source[]>,
    coming: ReadonlyMap<string, string>,
): Promise<OldAddress[]> {
    const waiting = [...known];
    const answers = new Map<string, OldAddress>();
    async function work(): Promise<void> {
        for (let next = waiting.shift(); next; next = waiting.shift()) {
            const [address, sources] = next;
            const end = await findEnd(site, address);
            const goal = coming.get(address);
            answers.set(
                address,
                goal === undefined
                    ? describeAnswer(address, sources, end)
                    : newAtSwitch(address, sources, end, goal),
            );
        }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    return [...known.keys()].flatMap((address) => answers.get(address) ?? []);
}

export function requireSameRedirects(
    planned: ReadonlyMap<string, string>,
    list: readonly OldAddress[],
): void {
    for (const [from, to] of planned) {
        const found = list.find(({ address }) => address === from);
        if (found?.goesTo !== to) {
            throw new Error(`${from} does not go to ${to} as in the plan.`);
        }
    }
}

if (import.meta.main) {
    const [site, exported] = process.argv.slice(2);
    if (site === undefined || exported === undefined) {
        throw new Error(
            'Give the address of the old shop and the file of Search Console.',
        );
    }
    const plan = await readFile(PLAN, 'utf8');
    const today = redirectsIn(plan, RedirectTable.Today);
    const coming = redirectsIn(plan, RedirectTable.AtSwitch);
    const planned = new Map([...today, ...coming]);
    const list = await askAll(
        site,
        joinSources({
            [Source.Links]: LINKS,
            [Source.PrintedCodes]: printedCodesIn(
                await readFile(PRINTED_CODES, 'utf8'),
            ),
            [Source.Redirects]: [...planned].flat(),
            [Source.SearchConsole]: (await readFile(exported, 'utf8'))
                .split('\n')
                .filter((line) => line.trim() !== ''),
            [Source.Sitemap]: await readSitemap(site, '/sitemap.xml'),
        }),
        coming,
    );
    requireSameRedirects(planned, list);
    await writeFile(LIST, `${JSON.stringify(list, null, 4)}\n`);
    console.log(`${list.length} addresses are in the list.`);
}
