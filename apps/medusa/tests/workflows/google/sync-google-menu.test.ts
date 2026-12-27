import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwGoogleFault } from '~/lib/google/errors';
import { type MenuRun, menuRunText } from '~/workflows/google/menu-run';
import { syncGoogleMenu } from '~/workflows/google/sync-google-menu';

import { makeDish } from '../menu/examples.ts';
import { makeCategory } from '../search/examples.ts';
import { type CopyRow, scopeWithCopies } from './pretend-copies.ts';

const calls = vi.hoisted(() => ({
    googleClient: vi.fn(),
    raiseAlert: vi.fn(),
    readCatalogue: vi.fn(),
    readSettings: vi.fn(),
    request:
        vi.fn<
            (options: {
                data?: unknown;
                method?: string;
                url: string;
            }) => unknown
        >(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        SITE_ADDRESS: 'https://example.test',
        SITE_KEY: 'invented',
        SITE_URL: 'http://site.example.test',
    }),
}));
vi.mock('~/lib/google/client', async (original) => ({
    ...(await original<object>()),
    googleClient: calls.googleClient,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    readCatalogue: calls.readCatalogue,
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: calls.raiseAlert }),
}));

const SETTINGS = { accountId: '1', locationId: '2', menuEnabled: true };
const NAME = 'accounts/1/locations/2/foodMenus';
const BOOK = {
    address: '/menu/',
    categories: [],
    state: 'ready',
    title: 'Menukaart',
};

const askSite = vi.fn<typeof fetch>();
let rows: CopyRow[] = [];
let location: object;
let present: object;

async function sync(previewOnly = false): Promise<MenuRun> {
    const { result } = await syncGoogleMenu(scopeWithCopies(rows)).run({
        input: { previewOnly },
    });
    return result;
}

function sentMenus(): unknown[] {
    return calls.request.mock.calls.flatMap(([{ data, method }]) =>
        method === 'PATCH' ? [data] : [],
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', askSite);
    rows = [];
    location = { metadata: { canHaveFoodMenus: true }, name: 'locations/2' };
    present = { name: NAME };
    askSite.mockImplementation(async () => Response.json(BOOK));
    calls.readSettings.mockResolvedValue(SETTINGS);
    calls.readCatalogue.mockResolvedValue({
        categories: [makeCategory('pizza', { name: 'Pizza' })],
        dishes: [makeDish('Pizza', { categoryIds: ['pizza'] })],
        packages: [],
        terms: [],
    });
    calls.googleClient.mockResolvedValue({ request: calls.request });
    calls.request.mockImplementation(async ({ data, method, url }) => {
        if (method === 'PATCH') {
            return { data, status: 200 };
        }
        return {
            data: url.includes('businessinformation') ? location : present,
            status: 200,
        };
    });
});

describe('sending the menu', () => {
    it('replaces the menu when every check fits', async () => {
        present = {
            menus: [{ sourceUrl: 'https://example.test/menu' }],
            name: NAME,
        };
        const run = await sync();
        expect(run).toEqual({ categories: 1, dishes: 1, state: 'sent' });
        expect(menuRunText(run)).toBe(
            'Google heeft de menukaart geaccepteerd: 1 categorie, 1 gerecht.',
        );
        expect(sentMenus()).toEqual([
            {
                menus: [
                    expect.objectContaining({
                        sourceUrl: 'https://example.test/menu/',
                    }),
                ],
                name: NAME,
            },
        ]);
        expect(rows).toMatchObject([
            {
                error: null,
                fingerprint: expect.any(String) as unknown,
                service: 'business_profile',
            },
        ]);
    });

    it.each<[string, () => void]>([
        [
            'several_menus',
            () => {
                present = {
                    menus: [
                        { sourceUrl: 'https://example.test/menu/' },
                        { sourceUrl: 'https://example.test/menu/' },
                    ],
                    name: NAME,
                };
            },
        ],
        [
            'other_address',
            () => {
                present = {
                    menus: [{ sourceUrl: 'https://other.example.test/' }],
                    name: NAME,
                };
            },
        ],
        [
            'other_address',
            () => {
                present = { menus: [{}], name: NAME };
            },
        ],
        [
            'location_wrong',
            () => {
                location = { metadata: {}, name: 'locations/2' };
            },
        ],
        [
            'location_wrong',
            () => {
                location = {
                    metadata: { canHaveFoodMenus: true },
                    name: 'locations/3',
                };
            },
        ],
        [
            'page_wrong',
            () => {
                askSite.mockResolvedValue(Response.json({ state: 'no_page' }));
            },
        ],
        [
            'site_silent',
            () => {
                askSite.mockRejectedValue(new Error('offline'));
            },
        ],
        [
            'no_fixed_price',
            () => {
                calls.readCatalogue.mockResolvedValue({
                    categories: [makeCategory('pizza')],
                    dishes: [
                        makeDish('Pizza', {
                            categoryIds: ['pizza'],
                            priceCents: null,
                        }),
                    ],
                });
            },
        ],
    ])('leaves the menu of Google alone with %s', async (fault, prepare) => {
        prepare();
        const run = await sync();
        expect(run).toMatchObject({ failure: { fault }, state: 'failed' });
        expect(menuRunText(run)).toMatch(/\.$/);
        expect(sentMenus()).toEqual([]);
        expect(calls.raiseAlert).toHaveBeenCalledOnce();
    });

    it('tells a fault once, and again after a good run', async () => {
        const good = present;
        const wrong = { menus: [{}], name: NAME };
        present = wrong;
        await sync();
        await sync();
        expect(calls.raiseAlert).toHaveBeenCalledOnce();
        present = good;
        await sync();
        present = wrong;
        await sync();
        expect(calls.raiseAlert).toHaveBeenCalledTimes(2);
    });

    it('names what Google refused', async () => {
        calls.request.mockRejectedValue({
            response: { data: {}, status: 403 },
        });
        expect(menuRunText(await sync())).toBe(
            'Google: de locatie lezen is mislukt (403). Controleer de rechten en verbind Google zo nodig opnieuw.',
        );
    });
});

describe('not sending the menu', () => {
    it.each([
        [{ menuEnabled: false }, 'off'],
        [{ accountId: '' }, 'incomplete'],
        [{ locationId: '' }, 'incomplete'],
    ])('with %o', async (settings, state) => {
        calls.readSettings.mockResolvedValue({ ...SETTINGS, ...settings });
        expect(await sync()).toEqual({ state });
        expect(calls.googleClient).not.toHaveBeenCalled();
    });

    it.each(['held_back', 'ended', 'permission_missing'] as const)(
        'without a connection: %s',
        async (fault) => {
            calls.googleClient.mockImplementation(async () =>
                throwGoogleFault('sign_in', fault),
            );
            expect(await sync()).toEqual({ fault, state: 'not_connected' });
            expect(rows).toEqual([]);
            expect(calls.raiseAlert).not.toHaveBeenCalled();
        },
    );

    it('counts a silent sign-in as a fault', async () => {
        calls.googleClient.mockImplementation(async () =>
            throwGoogleFault('sign_in', 'no_answer'),
        );
        expect(await sync()).toMatchObject({ state: 'failed' });
        expect(calls.raiseAlert).toHaveBeenCalledOnce();
    });

    it('only shows it as a preview', async () => {
        const run = await sync(true);
        expect(run).toMatchObject({
            menu: { sections: [expect.anything()] },
            state: 'preview',
        });
        expect(menuRunText(run)).toBe(
            'Voorbeeld. Er is niets naar Google gestuurd: 1 categorie, 1 gerecht.',
        );
        expect(calls.googleClient).not.toHaveBeenCalled();
        expect(calls.request).not.toHaveBeenCalled();
    });
});
