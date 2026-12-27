import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import {
    findMissing,
    homesOfParts,
} from '@minomarkt/infra/final-round/missing';
import { FLOWS, FlowTag } from '@minomarkt/tests/flows';

const PRIVACY_TEXT = 'infra/legal/privacybeleid.html';

let shop: string;

function write(file: string, text = ''): void {
    const path = join(shop, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
}

function testIn(folder: string): string {
    return folder.startsWith('tests/e2e/')
        ? `${folder}/all.spec.ts`
        : `${folder}/all.test.ts`;
}

function flowsIn(folder: string): string {
    return Object.entries(FlowTag)
        .filter(([, tag]) =>
            FLOWS.some(
                (flow) =>
                    flow.tag === tag &&
                    flow.writtenIn.some((home) => home.folder === folder),
            ),
        )
        .map(([name]) => `test('it', { tag: FlowTag.${name} }, () => {});`)
        .join('\n');
}

beforeEach(() => {
    shop = mkdtempSync(join(tmpdir(), 'shop-final-round-'));
    for (const { folder } of homesOfParts()) {
        write(testIn(folder), flowsIn(folder));
    }
    write(PRIVACY_TEXT, '<p>Land: Nederland.</p>');
});

afterEach(() => {
    rmSync(shop, { force: true, recursive: true });
});

it('finds nothing when every part and every flow has a test', () => {
    expect(findMissing(shop)).toEqual([]);
});

it('knows a folder for every part of the shop', () => {
    const parts = new Set(homesOfParts().map(({ part }) => part));
    const wanted = [
        ...Array.from({ length: 6 }, (_, index) => index + 1),
        ...Array.from({ length: 20 }, (_, index) => index + 10),
    ].map((number) => `P${String(number).padStart(2, '0')}`);

    expect([...parts].toSorted()).toEqual(wanted);
});

it('names a privacy text with an open value', () => {
    write(PRIVACY_TEXT, '<p>Bedrijf en land: [nog invullen].</p>');

    expect(findMissing(shop)).toEqual([
        'Privacytekst: vul in infra/legal/privacybeleid.html in wat er bij [nog invullen] hoort',
    ]);
});

it('names a part without a test', () => {
    rmSync(join(shop, 'tests/e2e/google'), { recursive: true });

    expect(findMissing(shop)).toEqual([
        'Bouwdeel P27: geen test in tests/e2e/google',
    ]);
});

it('names a flow without a test', () => {
    write(testIn('tests/e2e/printing'), "test('prints', () => {});");

    expect(findMissing(shop)).toEqual([
        'Verhaal 9 (@printing), bouwdeel P18: geen test in tests/e2e/printing',
    ]);
});

it('wants a flow in every folder that holds a piece of it', () => {
    write(testIn('tests/telegram'), "describe('cards', () => {});");

    expect(findMissing(shop)).toEqual([
        'Verhaal 7 (@order-steps), bouwdeel P17: geen test in tests/telegram',
    ]);
});

it('does not count a tag that is only imported', () => {
    write(
        testIn('tests/e2e/menu-designs'),
        "import { FlowTag } from '../../flows.ts';\ntest('it', () => {});",
    );

    expect(findMissing(shop)).toHaveLength(1);
});

it('does not take a longer name for the tag', () => {
    write(
        testIn('tests/e2e/requests'),
        "test('it', { tag: FlowTag.FormsOfLater }, () => {});",
    );

    expect(findMissing(shop)).toHaveLength(1);
});

it('does not count a unit test as a browser test', () => {
    rmSync(join(shop, testIn('tests/e2e/google')));
    write('tests/e2e/google/helper.test.ts');

    expect(findMissing(shop)).toHaveLength(1);
});
