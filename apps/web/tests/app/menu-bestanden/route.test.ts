import { Role } from '@minomarkt/shared/values/people';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/menu-bestanden/[file]/route';

const { loadDesigns, makeMenuFile, readStaff } = vi.hoisted(() => ({
    loadDesigns: vi.fn(),
    makeMenuFile: vi.fn(),
    readStaff: vi.fn(),
}));

vi.mock('~/content/sign-in/medusa-staff', () => ({ readStaff }));
vi.mock('~/features/menu-designs/files/make-file', () => ({ makeMenuFile }));
vi.mock('~/features/menu-designs/menu/load-designs', () => ({ loadDesigns }));

const LOADED = { designs: [], menu: {} };
const DOCUMENT = {
    design: 'tafelmenu',
    screens: 'grill,kapsalon',
    theme: 'light',
    type: 'pdf',
};

function ask(question: Record<string, string> = DOCUMENT) {
    return GET(
        new NextRequest(
            `https://winkel.example.test/menu-bestanden/menu.pdf?${new URLSearchParams(question)}`,
        ),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    loadDesigns.mockResolvedValue(LOADED);
    readStaff.mockResolvedValue({
        name: 'Sam',
        role: Role.Staff,
        userId: 'user_1',
    });
    makeMenuFile.mockResolvedValue({
        content: new TextEncoder().encode('%PDF'),
        fault: null,
    });
});

describe('the address of a menu file', () => {
    it('gives the file with its own name and kind', async () => {
        const answer = await ask();
        expect(answer.status).toBe(200);
        expect(answer.headers.get('content-type')).toBe('application/pdf');
        expect(answer.headers.get('content-disposition')).toBe(
            'attachment; filename="menu-tafelmenu.pdf"',
        );
        expect(answer.headers.get('x-robots-tag')).toBe('noindex');
        expect(await answer.text()).toBe('%PDF');
        expect(makeMenuFile).toHaveBeenCalledExactlyOnceWith(
            {
                address: 'tafelmenu',
                locale: 'nl',
                screens: ['grill', 'kapsalon'],
                theme: 'light',
                type: 'pdf',
            },
            LOADED,
        );
    });

    it('names a picture after its screen and theme', async () => {
        const answer = await ask({
            design: 'tv-creme',
            screens: 'grill',
            theme: 'dark',
            type: 'png',
        });
        expect(answer.headers.get('content-type')).toBe('image/png');
        expect(answer.headers.get('content-disposition')).toBe(
            'attachment; filename="menu-tv-creme-grill-donker.png"',
        );
    });

    it('takes the language of the page along', async () => {
        const answer = await ask({ ...DOCUMENT, language: 'fa' });
        expect(answer.headers.get('content-disposition')).toBe(
            'attachment; filename="menu-tafelmenu-fa.pdf"',
        );
        expect(makeMenuFile.mock.calls[0]?.[0]).toMatchObject({ locale: 'fa' });
    });

    it.each([
        ['nothing', {}],
        ['no design', { ...DOCUMENT, design: '' }],
        ['an unknown language', { ...DOCUMENT, language: 'xx' }],
        ['another theme', { ...DOCUMENT, theme: 'red' }],
        ['no screens', { ...DOCUMENT, screens: '' }],
        ['another kind', { ...DOCUMENT, type: 'jpg' }],
        ['a picture of two screens', { ...DOCUMENT, type: 'png' }],
    ])('does not exist for %s, and starts nothing', async (_name, question) => {
        expect((await ask(question)).status).toBe(404);
        expect(makeMenuFile).not.toHaveBeenCalled();
    });

    it('is for signed-in staff only', async () => {
        readStaff.mockResolvedValue(null);
        const answer = await ask();
        expect(answer.status).toBe(401);
        expect(loadDesigns).not.toHaveBeenCalled();
        expect(makeMenuFile).not.toHaveBeenCalled();
    });

    it('tells what went wrong', async () => {
        const fault = { photo: 'Kip' };
        makeMenuFile.mockResolvedValue({ content: null, fault });
        const answer = await ask();
        expect(answer.status).toBe(503);
        expect(await answer.json()).toEqual(fault);
    });

    it('fails without a menu', async () => {
        loadDesigns.mockResolvedValue({ code: 'busy', values: {} });
        expect((await ask()).status).toBe(503);
        expect(makeMenuFile).not.toHaveBeenCalled();
    });
});
