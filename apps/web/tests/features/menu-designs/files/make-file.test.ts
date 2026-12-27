import { logger } from '@minomarkt/observability/logger';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cremeSettings } from '~/content/designs/creme';
import { tableSettings } from '~/content/designs/table';
import { readDesignValues } from '~/features/menu-designs';
import { DesignKey } from '~/features/menu-designs/designs/design';
import type { MenuFile } from '~/features/menu-designs/files/file-names';
import {
    knownDesigns,
    makeMenuFile,
} from '~/features/menu-designs/files/make-file';
import { FileType } from '~/features/menu-designs/format/file-type';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';

import { sampleItem } from '../menu/sample-item';
import { sampleMenu } from '../menu/sample-menu';

vi.mock('~/environment', () => ({
    environment: {
        RENDER_URL: 'http://render.example.test:4000',
        SITE_KEY: 'invented',
    },
}));

const FILE: MenuFile = {
    address: 'tafelmenu',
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
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    render.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('the designs of which a file can be asked', () => {
    it('name their screens, except the one that counts them later', () => {
        expect(knownDesigns(loadedWith('Kip'))).toEqual([
            {
                address: 'tafelmenu',
                isPrinted: true,
                screens: ['grill', 'kapsalon'],
            },
            { address: 'tv-creme', isPrinted: false, screens: ['grill'] },
            { address: 'tv-klassiek', isPrinted: false, screens: null },
        ]);
    });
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
            path: '/menu-scherm/tafelmenu?screens=grill&theme=light',
        });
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

    it('names the photo that did not load', async () => {
        const loaded = loadedWith('photo');
        render.mockResolvedValueOnce(refusal(422, 'photo:Kip'));
        expect((await makeMenuFile(FILE, loaded)).fault).toEqual({
            photo: 'Kip',
            text: 'de foto van Kip laadt niet.',
        });
        render.mockResolvedValueOnce(refusal(422, 'photo:'));
        expect((await makeMenuFile(FILE, loaded)).fault).toEqual({
            photo: '',
            text: 'een foto laadt niet.',
        });
    });

    it.each([
        ['busy', () => Promise.resolve(refusal(504, 'Too slow'))],
        ['without the screen', () => Promise.resolve(refusal(422, 'screen:9'))],
        ['gone', () => Promise.reject(new TypeError('fetch failed'))],
    ])('fails when the render service is %s', async (state, answer) => {
        render.mockImplementation(answer);
        expect((await makeMenuFile(FILE, loadedWith(state))).fault).toEqual({
            text: 'het bestand kon niet worden gemaakt.',
        });
    });
});
