import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { receiptPage } from '@minomarkt/print/layout/render';
import { compileStyles } from '@minomarkt/print/styles/compile';
import {
    LETTERS_STYLESHEET,
    REPORT_STYLESHEET,
    STYLESHEETS,
} from '@minomarkt/print/styles/stylesheets';
import { DocumentKind, PaperLayout } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { inventOrder, inventReceipt, SOUP } from '../samples.ts';

let folder: string;

beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'receipt-styles-'));
    await compileStyles(pathToFileURL(`${folder}/`));
});

afterAll(() => rm(folder, { force: true, recursive: true }));

function classesOf(paper: PaperLayout): Set<string> {
    const receipt = inventReceipt(inventOrder([SOUP], { note: 'Zonder ui' }));
    const pages = Object.values(DocumentKind).map((kind) =>
        receiptPage({ ...receipt, kind }, paper),
    );
    return new Set(
        pages.flatMap((page) =>
            [...page.matchAll(/class="([^"]+)"/g)].flatMap(([, names = '']) =>
                names.split(' '),
            ),
        ),
    );
}

function asSelector(name: string): string {
    return `.${name.replaceAll(/[^\w-]/g, String.raw`\$&`)}`;
}

describe('the compiled stylesheets', () => {
    it('are one per paper, one for a report and one with letters', async () => {
        expect((await readdir(folder)).toSorted()).toEqual(
            [
                ...Object.values(STYLESHEETS),
                LETTERS_STYLESHEET,
                REPORT_STYLESHEET,
            ].toSorted(),
        );
    });

    it('carry the Arabic and Persian letters inside', async () => {
        const css = await readFile(
            path.join(folder, LETTERS_STYLESHEET),
            'utf8',
        );
        expect(css).toMatch(
            /^@font-face\{font-family:'Baloo Bhaijaan 2';.*url\(data:font\/woff2;base64,[\w+/=]+\)/,
        );
        expect(css).not.toMatch(/https?:/);
        for (const paper of Object.values(PaperLayout)) {
            const styles = await readFile(
                path.join(folder, STYLESHEETS[paper]),
                'utf8',
            );
            expect(styles).toContain('Baloo Bhaijaan 2');
        }
    });

    it.each(Object.values(PaperLayout))(
        'of %s start with the page and ask for nothing',
        async (paper) => {
            const css = await readFile(
                path.join(folder, STYLESHEETS[paper]),
                'utf8',
            );
            expect(css).toMatch(/^@page\s*\{/);
            expect(css).not.toMatch(/@import|url\(|@font-face/);
        },
    );

    it.each(Object.values(PaperLayout))(
        'of %s know every class of the layout',
        async (paper) => {
            const css = await readFile(
                path.join(folder, STYLESHEETS[paper]),
                'utf8',
            );
            const missing = [...classesOf(paper)].filter(
                (name) => !css.includes(asSelector(name)),
            );
            expect(missing).toEqual([]);
        },
    );
});
