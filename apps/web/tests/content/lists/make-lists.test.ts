import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeLists, writeLists } from '~/content/lists/make-lists';

let source: string;

function write(file: string, text = ''): void {
    const target = path.join(source, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
}

function writePiece(file: string, slug: string): void {
    write(
        file,
        `export const piece = {\n    fields: [],\n    slug: '${slug}',\n};\n`,
    );
}

function writeBlock(name: string, slug = name): void {
    writePiece(`blocks/${name}/config.ts`, slug);
    write(`blocks/${name}/${name}.tsx`);
}

beforeEach(() => {
    source = mkdtempSync(path.join(tmpdir(), 'minomarkt-lists-'));
});

afterEach(() => {
    rmSync(source, { force: true, recursive: true });
});

describe('makeLists', () => {
    it('gives empty lists without any file', () => {
        const { blocks, config, views } = makeLists(source);
        expect(blocks).toContain('export const blocks: Block[] = [];');
        expect(config).toContain('export const globals: GlobalConfig[] = [];');
        expect(config).toContain('export const plugins: Plugin[] = [];');
        expect(config).toContain('export const designs: MenuDesign[] = [];');
        expect(views).toBe('export const blockViews = {\n} as const;\n');
    });

    it('puts every list in the order of the alphabet', () => {
        writeBlock('split-content');
        writeBlock('accordion');
        writePiece('content/globals/site.ts', 'site');
        writePiece('content/globals/footer.ts', 'footer');
        write('content/plugins/seo.ts');
        write('content/plugins/moved-addresses.ts');
        writePiece('content/designs/table.ts', 'table');
        writePiece('content/designs/classic.ts', 'classic');
        const { blocks, config } = makeLists(source);
        expect(blocks).toContain(
            'blocks: Block[] = [blockAccordion, blockSplitContent];',
        );
        expect(config).toContain(
            'globals: GlobalConfig[] = [globalFooter, globalSite];',
        );
        expect(config).toContain(
            'plugins: Plugin[] = [pluginMovedAddresses, pluginSeo];',
        );
        expect(config).toContain(
            'designs: MenuDesign[] = [designClassic, designTable];',
        );
    });

    it('keeps the part that shows a block out of the list for Payload', () => {
        writeBlock('split-content', 'splitContent');
        const { blocks, config, views } = makeLists(source);
        expect(blocks).toContain(
            "import { splitContent as blockSplitContent } from '~/blocks/split-content/config';",
        );
        expect(blocks).not.toContain('blocks/split-content/split-content');
        expect(config).toContain("export { blocks } from './made-blocks';");
        expect(views).toContain(
            "import { SplitContent as ViewSplitContent } from '~/blocks/split-content/split-content';",
        );
        expect(views).toContain("'splitContent': ViewSplitContent,");
        expect(views).not.toContain('/config');
    });

    it('stops at two blocks with the same slug and names both', () => {
        writeBlock('cart');
        writeBlock('old-cart', 'cart');
        expect(() => makeLists(source)).toThrow(
            'blocks/cart/config.ts and blocks/old-cart/config.ts have the same slug: cart.',
        );
    });

    it('stops at two globals with the same slug', () => {
        writePiece('content/globals/footer.ts', 'site');
        writePiece('content/globals/site.ts', 'site');
        expect(() => makeLists(source)).toThrow('have the same slug: site.');
    });

    it('allows a block and a global with the same slug', () => {
        writeBlock('footer');
        writePiece('content/globals/footer.ts', 'footer');
        expect(() => makeLists(source)).not.toThrow();
    });

    it('stops at a slug that it cannot read', () => {
        write('content/globals/site.ts', 'export const site = { slug: SITE };');
        expect(() => makeLists(source)).toThrow('content/globals/site.ts');
    });

    it('stops at a block without the part that shows it', () => {
        writePiece('blocks/cart/config.ts', 'cart');
        expect(() => makeLists(source)).toThrow('blocks/cart/cart.tsx');
    });

    it('stops at a name that is not in kebab-case', () => {
        write('content/plugins/movedAddresses.ts');
        expect(() => makeLists(source)).toThrow(
            'content/plugins/movedAddresses.ts',
        );
    });
});

describe('writeLists', () => {
    it('writes both lists and gives the same the second time', () => {
        writeBlock('cart');
        mkdirSync(path.join(source, 'content/lists'), { recursive: true });
        writeLists(source);
        const file = path.join(source, 'content/lists/made.ts');
        const first = readFileSync(file, 'utf8');
        writeLists(source);
        expect(readFileSync(file, 'utf8')).toBe(first);
        expect(
            readFileSync(
                path.join(source, 'content/lists/made-views.tsx'),
                'utf8',
            ),
        ).toContain('ViewCart');
    });
});
