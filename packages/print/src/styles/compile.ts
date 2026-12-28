import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/postcss';
import postcss, { type AtRule } from 'postcss';

import {
    COMPILED,
    LETTERS_STYLESHEET,
    REPORT_STYLESHEET,
    STYLESHEETS,
} from './stylesheets.ts';

const ARABIC_LETTERS = new URL(
    '../../fonts/baloo-bhaijaan-arabic.woff2',
    import.meta.url,
);
const ARABIC_RANGE =
    'U+600-6FF, U+750-77F, U+200C-200E, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC';
const OUTSIDE = /@import|url\(|@font-face/i;

async function compileStylesheet(source: URL): Promise<string> {
    const { root } = await postcss([tailwindcss({ optimize: true })]).process(
        await readFile(source),
        { from: fileURLToPath(source) },
    );
    const pages: AtRule[] = [];
    root.walkAtRules('page', (rule) => {
        pages.push(rule);
    });
    const [page] = pages;
    if (page === undefined || pages.length > 1) {
        throw new Error(`${source.pathname} needs exactly one @page rule.`);
    }
    page.remove();
    const css = `${page.toString()}\n${root.toString()}`;
    if (OUTSIDE.test(css)) {
        throw new Error(`${source.pathname} asks for something from outside.`);
    }
    return css;
}

async function lettersInside(): Promise<string> {
    const file = await readFile(ARABIC_LETTERS, 'base64');
    return `@font-face{font-family:'Baloo Bhaijaan 2';font-weight:400 800;src:url(data:font/woff2;base64,${file}) format('woff2');unicode-range:${ARABIC_RANGE}}`;
}

export async function compileStyles(folder: URL): Promise<void> {
    await mkdir(folder, { recursive: true });
    const names = [...Object.values(STYLESHEETS), REPORT_STYLESHEET];
    await Promise.all([
        ...names.map(async (name) => {
            const source = new URL(name, import.meta.url);
            const styles = await compileStylesheet(source);
            await writeFile(new URL(name, folder), styles);
        }),
        lettersInside().then((letters) =>
            writeFile(new URL(LETTERS_STYLESHEET, folder), letters),
        ),
    ]);
}

if (import.meta.main) {
    await compileStyles(COMPILED);
}
