import type { Payload } from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { placeLegalTexts } from '~/content/tools/legal-texts';

vi.mock('~/environment', () => ({ environment: {} }));

interface Page {
    _status: string;
    address: string;
    blocks: unknown[];
    id: number;
    text: unknown;
}

let pages: Page[];
let html: string;
const kept = new Map<string, unknown>();
const create = vi.fn();
const update = vi.fn();

const payload = {
    create,
    find: ({ where }: { where: { address: { equals: string } } }) =>
        Promise.resolve({
            docs: pages.filter(
                ({ address }) => address === where.address.equals,
            ),
        }),
    findByID: ({ id }: { id: number }) =>
        Promise.resolve(structuredClone(pages.find((one) => one.id === id))),
    findGlobal: () => Promise.resolve({}),
    kv: {
        get: (key: string) => Promise.resolve(kept.get(key) ?? null),
        set: (key: string, value: unknown) =>
            Promise.resolve(void kept.set(key, value)),
    },
    update,
} as unknown as Payload;

function run(isTest = false): Promise<string[]> {
    return placeLegalTexts(payload, {
        isTest,
        readText: () => Promise.resolve(html),
    });
}

function addPage(address: string, text: unknown, blocks: unknown[] = []) {
    const id = pages.length + 1;
    pages.push({ _status: 'published', address, blocks, id, text });
}

beforeEach(() => {
    kept.clear();
    pages = [];
    html = '<p>Eerste tekst</p>';
    create.mockReset().mockImplementation(({ data }) => {
        addPage(data.address, data.text);
        return Promise.resolve({ id: pages.length });
    });
    update.mockReset().mockImplementation(({ data, id }) => {
        Object.assign(pages.find((one) => one.id === id) ?? {}, data);
        return Promise.resolve({ id });
    });
});

describe('the legal texts', () => {
    it('make the two pages when they are not there', async () => {
        await run();
        expect(pages.map(({ address }) => address)).toEqual([
            'privacybeleid',
            'cookiebeleid',
        ]);
    });

    it('fill an empty page', async () => {
        addPage('privacybeleid', null);
        await run();
        expect(update).toHaveBeenCalledOnce();
        expect(JSON.stringify(pages[0]?.text)).toContain('Eerste tekst');
    });

    it('change nothing the second time', async () => {
        await run();
        create.mockClear();
        await expect(run()).resolves.toEqual([
            'Privacybeleid: de nieuwste tekst staat er al.',
            'Cookiebeleid: de nieuwste tekst staat er al.',
        ]);
        expect(create).not.toHaveBeenCalled();
        expect(update).not.toHaveBeenCalled();
    });

    it('bring a newer text when nobody touched the old one', async () => {
        await run();
        html = '<p>Tweede tekst</p>';
        await run();
        expect(JSON.stringify(pages)).not.toContain('Eerste tekst');
        expect(update).toHaveBeenCalledTimes(2);
    });

    it('never replace what the owner changed or wrote', async () => {
        await run();
        const [privacy, cookies] = pages;
        Object.assign(privacy ?? {}, { text: { root: 'Van mij' } });
        Object.assign(cookies ?? {}, { text: null, blocks: [{}] });
        html = '<p>Tweede tekst</p>';
        const lines = await run();
        expect(update).not.toHaveBeenCalled();
        expect(lines[0]).toContain('van de eigenaar');
        expect(lines[1]).toContain('van de eigenaar');
    });

    it('only tell what waits with the word test', async () => {
        await expect(run(true)).resolves.toEqual([
            'Privacybeleid: de nieuwe tekst wacht.',
            'Cookiebeleid: de nieuwe tekst wacht.',
        ]);
        expect(create).not.toHaveBeenCalled();
        expect(kept.size).toBe(0);
    });
});
