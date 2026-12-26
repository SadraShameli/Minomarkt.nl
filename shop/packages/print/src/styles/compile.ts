import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/postcss';
import postcss, { type AtRule } from 'postcss';

import { COMPILED, STYLESHEETS } from './stylesheets.ts';

const OUTSIDE = /@import|url\(|@font-face/i;

export async function compileStylesheet(source: URL): Promise<string> {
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

export async function compileStyles(folder: URL): Promise<void> {
    await mkdir(folder, { recursive: true });
    for (const name of Object.values(STYLESHEETS)) {
        const source = new URL(name, import.meta.url);
        await writeFile(
            new URL(name, folder),
            await compileStylesheet(source),
        );
    }
}

if (import.meta.main) {
    await compileStyles(COMPILED);
}
