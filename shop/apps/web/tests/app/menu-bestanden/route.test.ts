import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/(site)/menu-bestanden/[file]/route';

const { knownDesigns, loadDesigns, makeMenuFile, startTry } = vi.hoisted(
    () => ({
        knownDesigns: vi.fn(),
        loadDesigns: vi.fn(),
        makeMenuFile: vi.fn(),
        startTry: vi.fn(),
    }),
);

vi.mock('~/features/menu-designs/files/make-file', () => ({
    knownDesigns,
    makeMenuFile,
}));
vi.mock('~/features/menu-designs/menu/load-designs', () => ({ loadDesigns }));
vi.mock('~/server/visitor-address', () => ({
    readVisitorAddress: () => Promise.resolve('192.0.2.7'),
}));
vi.mock('~/server/wrong-tries', () => ({ startTry }));

const LOADED = { designs: [], menu: {} };

function ask(file: string, question = '') {
    return GET(
        new NextRequest(
            `https://winkel.example.test/menu-bestanden/${file}${question}`,
        ),
        { params: Promise.resolve({ file }) },
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    loadDesigns.mockResolvedValue(LOADED);
    knownDesigns.mockReturnValue([
        { address: 'tafelmenu', isPrinted: true, screens: ['grill'] },
    ]);
    startTry.mockResolvedValue({ waitSeconds: 0 });
    makeMenuFile.mockResolvedValue({
        content: new TextEncoder().encode('%PDF'),
        fault: null,
    });
});

describe('the address of a menu file', () => {
    it('gives the file with its own name and kind', async () => {
        const answer = await ask('menu-tafelmenu.pdf');
        expect(answer.status).toBe(200);
        expect(answer.headers.get('content-type')).toBe('application/pdf');
        expect(answer.headers.get('content-disposition')).toBe(
            'attachment; filename="menu-tafelmenu.pdf"',
        );
        expect(answer.headers.get('x-robots-tag')).toBe('noindex');
        expect(await answer.text()).toBe('%PDF');
        expect(startTry).toHaveBeenCalledWith('menu_files', '192.0.2.7');
    });

    it.each([
        ['menu-verzonnen.pdf', ''],
        ['menu-tafelmenu.pdf', '?theme=red'],
        ['menu-tafelmenu.pdf', '?screens='],
        ['menu-tafelmenu.pdf', '?screens=verzonnen'],
    ])('%s%s does not exist, and starts nothing', async (file, question) => {
        expect((await ask(file, question)).status).toBe(404);
        expect(startTry).not.toHaveBeenCalled();
        expect(makeMenuFile).not.toHaveBeenCalled();
    });

    it('refuses who asks too much', async () => {
        startTry.mockResolvedValue({ waitSeconds: 60 });
        const answer = await ask('menu-tafelmenu.pdf');
        expect(answer.status).toBe(429);
        expect(answer.headers.get('retry-after')).toBe('60');
        expect(makeMenuFile).not.toHaveBeenCalled();
    });

    it('tells what went wrong', async () => {
        const fault = { photo: 'Kip', reason: 'photo', text: 'Verzonnen' };
        makeMenuFile.mockResolvedValue({ content: null, fault });
        const answer = await ask('menu-tafelmenu.pdf');
        expect(answer.status).toBe(503);
        expect(await answer.json()).toEqual(fault);
    });

    it('fails without a menu', async () => {
        loadDesigns.mockResolvedValue({ code: 'busy', values: {} });
        expect((await ask('menu-tafelmenu.pdf')).status).toBe(503);
        expect(makeMenuFile).not.toHaveBeenCalled();
    });
});
