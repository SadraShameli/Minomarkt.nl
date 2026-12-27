import { captureError } from '@minomarkt/observability/logger';
import type * as Logger from '@minomarkt/observability/logger';
import { Locale } from '@minomarkt/shared/values/locale';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cremeSettings } from '~/content/designs/creme';
import { tableSettings } from '~/content/designs/table';
import { readDesignValues } from '~/features/menu-designs';
import { DesignKey } from '~/features/menu-designs/designs/design';
import type { MenuFile } from '~/features/menu-designs/files/file-names';
import { makeMenuFile } from '~/features/menu-designs/files/make-file';
import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';

import { sampleItem } from '../menu/sample-item';
import { sampleMenu } from '../menu/sample-menu';

vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<typeof Logger>()),
    captureError: vi.fn(),
}));
vi.mock('~/environment', () => ({
    environment: {
        RENDER_URL: 'http://render.example.test:4000',
        SITE_KEY: 'invented',
    },
}));

const FILE: MenuFile = {
    address: 'tafelmenu',
    locale: Locale.Dutch,
    screens: ['grill'],
    theme: ScreenTheme.Light,
    type: FileType.Pdf,
};
const render =
    vi.fn<
        (
            address: string | URL,
            options?: RequestInit & { readonly body?: string },
        ) => Promise<Response>
    >();

function loadedWith(dish: string): LoadedDesigns {
    const { business, categories, items } = sampleMenu({
        Grill: [sampleItem(dish)],
    });
    const known = {
        categoryIds: new Set(['Grill']),
        dishIds: new Set([dish]),
    };
    return {
        designs: [
            {
                address: 'tafelmenu',
                id: '1',
                key: DesignKey.Table,
                name: 'Tafelmenu',
                values: readDesignValues(
                    tableSettings,
                    { table_grill_categories: ['Grill'] },
                    known,
                ),
            },
            {
                address: 'tv-creme',
                id: '2',
                key: DesignKey.Creme,
                name: 'TV Crème',
                values: readDesignValues(
                    cremeSettings,
                    { creme_grill_left_categories: ['Grill'] },
                    known,
                ),
            },
            {
                address: 'tv-klassiek',
                id: '3',
                key: DesignKey.Classic,
                name: 'TV Klassiek',
                values: {},
            },
        ],
        menu: { business, categories, items: items(['Grill']) },
    };
}

function refusal(status: number, text: string): Response {
    return Response.json({ code: 'invented', text }, { status });
}

beforeEach(() => {
    vi.stubGlobal('fetch', render);
    vi.mocked(captureError).mockClear();
});

afterEach(() => {
    render.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('a menu file', () => {
    it('is asked with its paper', async () => {
        render.mockImplementation(async () => new Response('%PDF'));
        const { content } = await makeMenuFile(FILE, loadedWith('paper'));
        expect(new TextDecoder().decode(content ?? undefined)).toBe('%PDF');
        expect(render).toHaveBeenCalledOnce();
        const asked = render.mock.calls[0];
        expect(String(asked?.[0])).toBe('http://render.example.test:4000/pdf');
        expect(JSON.parse(asked?.[1]?.body ?? '')).toEqual({
            paper: { heightMm: 210, widthMm: 148 },
            path: '/menu-scherm/nl/tafelmenu?screens=grill&theme=light',
        });
    });

    it('is asked in its language', async () => {
        render.mockImplementation(async () => new Response('%PDF'));
        await makeMenuFile(
            { ...FILE, locale: Locale.Persian },
            loadedWith('language'),
        );
        expect(JSON.parse(render.mock.calls[0]?.[1]?.body ?? '')).toMatchObject(
            {
                path: '/menu-scherm/fa/tafelmenu?screens=grill&theme=light',
            },
        );
    });

    it('for the TV is a picture of twice the size', async () => {
        render.mockImplementation(async () => new Response('png'));
        await makeMenuFile(
            { ...FILE, address: 'tv-creme', type: FileType.Png },
            loadedWith('picture'),
        );
        const asked = render.mock.calls[0];
        expect(String(asked?.[0])).toBe(
            'http://render.example.test:4000/image',
        );
        expect(JSON.parse(asked?.[1]?.body ?? '')).toMatchObject({
            scale: 2,
            size: { heightPx: 1080, widthPx: 1920 },
        });
    });

    it.each([
        ['an unknown design', { address: 'verzonnen' }],
        ['a document of a TV screen', { address: 'tv-creme' }],
    ])('is not asked for %s', async (_name, changes) => {
        const made = await makeMenuFile(
            { ...FILE, ...changes },
            loadedWith('nothing'),
        );
        expect(made.fault).toEqual({});
        expect(render).not.toHaveBeenCalled();
    });

    it('names the photo that did not load', async () => {
        const loaded = loadedWith('photo');
        render.mockResolvedValueOnce(refusal(422, 'photo:Kip'));
        expect((await makeMenuFile(FILE, loaded)).fault).toEqual({
            photo: 'Kip',
        });
        render.mockResolvedValueOnce(refusal(422, 'photo:'));
        expect((await makeMenuFile(FILE, loaded)).fault).toEqual({
            photo: '',
        });
    });

    it.each([
        ['busy', () => Promise.resolve(refusal(504, 'Too slow'))],
        ['without the screen', () => Promise.resolve(refusal(422, 'screen:9'))],
        ['gone', () => Promise.reject(new TypeError('fetch failed'))],
    ])('fails when the render service is %s', async (state, answer) => {
        render.mockImplementation(answer);
        expect((await makeMenuFile(FILE, loadedWith(state))).fault).toEqual({});
        expect(captureError).toHaveBeenCalledOnce();
    });
});
