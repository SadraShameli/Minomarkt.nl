import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Field } from 'payload';

export interface MenuDesign {
    readonly fields: Field[];
    readonly label: string;
    readonly slug: string;
}

interface Piece {
    readonly file: string;
    readonly name: string;
}

interface PieceWithSlug extends Piece {
    readonly slug: string;
}

interface Lists {
    readonly blocks: string;
    readonly config: string;
    readonly views: string;
}

const PIECE_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const TYPESCRIPT_FILE = /\.ts$/;
const OWN_SLUG = /^ {4}slug: '([^']+)',?$/m;

function camelCase(name: string): string {
    return name.replaceAll(/-([a-z0-9])/g, (_, letter: string) =>
        letter.toUpperCase(),
    );
}

function pascalCase(name: string): string {
    const camel = camelCase(name);
    return camel.charAt(0).toUpperCase() + camel.slice(1);
}

function checkName({ file, name }: Piece): void {
    if (!PIECE_NAME.test(name)) {
        throw new Error(`${file} needs a name in kebab-case.`);
    }
}

function readFolder(source: string, folder: string) {
    const place = path.join(source, folder);
    return existsSync(place)
        ? readdirSync(place, { withFileTypes: true })
        : [];
}

function findFiles(source: string, folder: string): Piece[] {
    return readFolder(source, folder)
        .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
        .map((entry) => entry.name.replace(TYPESCRIPT_FILE, ''))
        .toSorted()
        .map((name) => ({ file: `${folder}/${name}.ts`, name }));
}

function findBlocks(source: string): Piece[] {
    return readFolder(source, 'blocks')
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .toSorted()
        .map((name) => {
            for (const file of ['config.ts', `${name}.tsx`]) {
                if (!existsSync(path.join(source, 'blocks', name, file))) {
                    throw new Error(`blocks/${name}/${file} is missing.`);
                }
            }
            return { file: `blocks/${name}/config.ts`, name };
        });
}

function withSlugs(source: string, pieces: readonly Piece[]): PieceWithSlug[] {
    const files = new Map<string, string>();
    return pieces.map((piece) => {
        const text = readFileSync(path.join(source, piece.file), 'utf8');
        const slug = OWN_SLUG.exec(text)?.[1];
        if (slug === undefined) {
            throw new Error(`${piece.file} needs its slug as plain text.`);
        }
        const other = files.get(slug);
        if (other !== undefined) {
            throw new Error(
                `${other} and ${piece.file} have the same slug: ${slug}.`,
            );
        }
        files.set(slug, piece.file);
        return { ...piece, slug };
    });
}

function importLines(pieces: readonly Piece[], prefix: string): string[] {
    return pieces.map(({ file, name }) => {
        const address = file.replace(TYPESCRIPT_FILE, '');
        return `import { ${camelCase(name)} as ${prefix}${pascalCase(name)} } from '~/${address}';`;
    });
}

function listLine(
    list: string,
    type: string,
    pieces: readonly Piece[],
    prefix: string,
): string {
    const names = pieces.map(({ name }) => `${prefix}${pascalCase(name)}`);
    return `export const ${list}: ${type}[] = [${names.join(', ')}];`;
}

function joinLines(lines: readonly string[]): string {
    return `${lines.join('\n')}\n`;
}

export function makeLists(source: string): Lists {
    const blockPieces = findBlocks(source);
    const globalPieces = findFiles(source, 'content/globals');
    const plugins = findFiles(source, 'content/plugins');
    const designPieces = findFiles(source, 'content/designs');
    for (const piece of [
        ...blockPieces,
        ...globalPieces,
        ...plugins,
        ...designPieces,
    ]) {
        checkName(piece);
    }
    const blocks = withSlugs(source, blockPieces);
    const globals = withSlugs(source, globalPieces);
    const designs = withSlugs(source, designPieces);
    return {
        blocks: joinLines([
            "import type { Block } from 'payload';",
            ...importLines(blocks, 'block'),
            listLine('blocks', 'Block', blocks, 'block'),
        ]),
        config: joinLines([
            "import type { GlobalConfig, Plugin } from 'payload';",
            "import type { MenuDesign } from './make-lists';",
            ...importLines(globals, 'global'),
            ...importLines(plugins, 'plugin'),
            ...importLines(designs, 'design'),
            "export { blocks } from './made-blocks';",
            listLine('globals', 'GlobalConfig', globals, 'global'),
            listLine('plugins', 'Plugin', plugins, 'plugin'),
            listLine('designs', 'MenuDesign', designs, 'design'),
        ]),
        views: joinLines([
            ...blocks.map(({ name }) => {
                const view = pascalCase(name);
                return `import { ${view} as View${view} } from '~/blocks/${name}/${name}';`;
            }),
            'export const blockViews = {',
            ...blocks.map(
                ({ name, slug }) => `    '${slug}': View${pascalCase(name)},`,
            ),
            '} as const;',
        ]),
    };
}

export function writeLists(source: string): void {
    const { blocks, config, views } = makeLists(source);
    const folder = path.join(source, 'content/lists');
    writeFileSync(path.join(folder, 'made-blocks.ts'), blocks);
    writeFileSync(path.join(folder, 'made.ts'), config);
    writeFileSync(path.join(folder, 'made-views.tsx'), views);
}

if (import.meta.main) {
    writeLists(path.resolve(import.meta.dirname, '../..'));
}
