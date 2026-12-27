import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { ShopMode } from '@minomarkt/shared/mode';

import { runToEnd, type Settings, type Work } from '../local/processes.ts';

const App = {
    Medusa: 'medusa',
    Web: 'web',
} as const;

type App = (typeof App)[keyof typeof App];

export interface Loader {
    readonly app: App;
    readonly name: string;
}

interface FoundLoaders {
    readonly missing: readonly Loader[];
    readonly ready: readonly Loader[];
}

interface LoadResult {
    readonly missing: readonly Loader[];
    readonly skipped: readonly string[];
}

interface Loading {
    readonly isEmptyShop: boolean;
    readonly run?: (work: Work, stop?: AbortSignal) => Promise<string>;
    readonly settings: Settings;
    readonly shop?: string;
    readonly stop?: AbortSignal;
    readonly tellSite?: (settings: Settings) => Promise<boolean>;
}

const SHOP_FOLDER = path.resolve(import.meta.dirname, '../..');
const LOADER_DIGITS = 3;
const LOADER_FILE = /^\d{3}-[a-z0-9-]+\.ts$/;
const SKIPPED = /Overgeslagen: (.+)$/gm;
const STAFF_LOADER = '040-staff';
const LONGEST_ANSWER = 30_000;
const SITE_NOT_TOLD =
    'de site weet nog niet dat er nieuwe gegevens zijn. Een pagina kan nog even ontbreken';

const APP_FOLDERS = {
    [App.Medusa]: 'apps/medusa',
    [App.Web]: 'apps/web',
} as const satisfies Record<App, string>;

const LOADER_FOLDERS = {
    [App.Medusa]: 'src/start-data',
    [App.Web]: 'src/content/start-data',
} as const satisfies Record<App, string>;

const COMMANDS = {
    [App.Medusa]: ['bun', '--bun', 'medusa', 'exec'],
    [App.Web]: ['bun', '--bun', 'payload', 'run', '--disable-transpile'],
} as const satisfies Record<App, readonly [string, ...string[]]>;

const EXPECTED = {
    [App.Medusa]: [
        '020-catalogue',
        '030-customers',
        STAFF_LOADER,
        '045-settings',
        '110-terms',
        '120-choices',
        '130-packages',
        '140-dish-details',
        '145-coupons',
        '150-orders',
        '155-requests',
    ],
    [App.Web]: [
        '010-photos',
        '020-content',
        '050-menu-designs',
        '160-pages',
        '170-menus',
    ],
} as const satisfies Record<App, readonly string[]>;

function numberOf({ name }: Loader): number {
    return Number(name.slice(0, LOADER_DIGITS));
}

function byNumber(one: Loader, other: Loader): number {
    return (
        numberOf(one) - numberOf(other) ||
        one.app.localeCompare(other.app) ||
        one.name.localeCompare(other.name)
    );
}

function readNames(folder: string): readonly string[] {
    return existsSync(folder)
        ? readdirSync(folder)
              .filter((file) => LOADER_FILE.test(file))
              .map((file) => path.basename(file, '.ts'))
        : [];
}

export function findLoaders(shop = SHOP_FOLDER): FoundLoaders {
    const perApp = Object.values(App).map((app) => {
        const names = readNames(
            path.join(shop, APP_FOLDERS[app], LOADER_FOLDERS[app]),
        );
        return {
            missing: EXPECTED[app]
                .filter((name) => !names.includes(name))
                .map((name) => ({ app, name })),
            ready: names.map((name) => ({ app, name })),
        };
    });
    return {
        missing: perApp.flatMap(({ missing }) => missing).toSorted(byNumber),
        ready: perApp.flatMap(({ ready }) => ready).toSorted(byNumber),
    };
}

export async function tellSite({
    SITE_KEY = '',
    SITE_URL,
}: Settings): Promise<boolean> {
    try {
        const answer = await fetch(new URL('/internal/refresh', SITE_URL), {
            body: JSON.stringify({ all: true }),
            headers: {
                'content-type': 'application/json',
                'x-site-key': SITE_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_ANSWER),
        });
        return answer.ok;
    } catch {
        return false;
    }
}

export async function loadStartData({
    isEmptyShop,
    run = runToEnd,
    settings,
    shop = SHOP_FOLDER,
    stop,
    tellSite: tell = tellSite,
}: Loading): Promise<LoadResult> {
    if (settings.SHOP_MODE === ShopMode.Live) {
        throw new Error('In de echte winkel komen geen verzonnen gegevens.');
    }
    const isWanted = ({ name }: Loader): boolean =>
        !isEmptyShop || name === STAFF_LOADER;
    const { missing, ready } = findLoaders(shop);
    const skipped: string[] = [];
    try {
        for (const { app, name } of ready.filter(isWanted)) {
            const output = await run(
                {
                    command: [
                        ...COMMANDS[app],
                        `./${LOADER_FOLDERS[app]}/${name}.ts`,
                    ],
                    folder: path.join(shop, APP_FOLDERS[app]),
                    name: `${app}-${name}`,
                    settings,
                },
                stop,
            );
            skipped.push(
                ...[...output.matchAll(SKIPPED)].flatMap(
                    ([, what]) => what ?? [],
                ),
            );
        }
    } finally {
        if (!(await tell(settings))) {
            skipped.push(SITE_NOT_TOLD);
        }
    }
    return { missing: missing.filter(isWanted), skipped };
}
