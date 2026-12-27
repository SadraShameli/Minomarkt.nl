import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER, WEB_FOLDER } from '@minomarkt/web/tests/folders';

const PACKAGES = path.join(WEB_FOLDER, '../../packages');
const PAGES = path.join(SOURCE_FOLDER, 'app');

const STATEMENT =
    /^(import|export) (?!type\b)(?:([^;']*?) from )?'([^']+)';$/gm;
const TYPES = /^(?:import|export) type\b[^;]*;$/gm;
const LATE = /\bimport\(\s*'([^']+)'/g;
const LIST = /\{([^}]*)\}/;
const ENDINGS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const CODE = /\.tsx?$/;
const BESIDE_A_PAGE = [
    'error.tsx',
    'layout.tsx',
    'loading.tsx',
    'not-found.tsx',
];

interface Load {
    readonly address: string;
    readonly isPassedOn: boolean;
    readonly names: readonly string[] | null;
}

interface SourceFile {
    readonly code: string;
    readonly isAction: boolean;
    readonly isBrowser: boolean;
    readonly isList: boolean;
    readonly late: readonly string[];
    readonly loads: readonly Load[];
}

export interface AskedFile {
    readonly file: string;
    readonly names: readonly string[] | null;
}

interface SitePage {
    readonly name: string;
    readonly starts: readonly string[];
}

interface BrowserCode {
    readonly files: ReadonlySet<string>;
    readonly packages: ReadonlyMap<string, string>;
}

const read = new Map<string, SourceFile>();

function namesIn(what: string | undefined): readonly string[] | null {
    const list = LIST.exec(what ?? '')?.[1];
    return list === undefined || !(what ?? '').startsWith('{')
        ? null
        : list
              .split(',')
              .map((name) => name.trim())
              .filter((name) => name !== '' && !name.startsWith('type '))
              .map((name) => name.split(' as ', 1)[0] ?? name);
}

export function sourceFile(file: string): SourceFile {
    const known = read.get(file);
    if (known) {
        return known;
    }
    const code = readFileSync(file, 'utf8');
    const found = {
        code,
        isAction: code.startsWith("'use server'"),
        isBrowser: code.startsWith("'use client'"),
        isList: code.replace(TYPES, '').replace(STATEMENT, '').trim() === '',
        late: [...code.matchAll(LATE)].map(([, address = '']) => address),
        loads: [...code.matchAll(STATEMENT)]
            .map(([, kind, what, address = '']) => ({
                address,
                isPassedOn: kind === 'export',
                names: namesIn(what),
            }))
            .filter(({ names }) => names?.length !== 0),
    };
    read.set(file, found);
    return found;
}

function fileAt(from: string, address: string): string | null {
    const [scope, name = '', ...rest] = address.split('/');
    const isOwnPackage = scope === '@minomarkt' && name !== 'web';
    if (!isOwnPackage && !address.startsWith('.') && scope !== '~') {
        return null;
    }
    const place = isOwnPackage
        ? path.join(PACKAGES, name, 'src', ...rest)
        : address.startsWith('~/')
          ? path.join(SOURCE_FOLDER, address.slice(2))
          : path.join(path.dirname(from), address);
    const file = ENDINGS.map((ending) => `${place}${ending}`).find(
        (one) => existsSync(one) && statSync(one).isFile(),
    );
    if (file === undefined) {
        throw new Error(
            `${from} loads ${address}, which this test cannot find`,
        );
    }
    return CODE.test(file) ? file : null;
}

function askedBy({ file, names }: AskedFile): readonly Load[] {
    const { isAction, isList, loads } = sourceFile(file);
    if (isAction) {
        return [];
    }
    return isList && names !== null
        ? loads.flatMap((load) => {
              const asked =
                  load.names?.filter((name) => names.includes(name)) ?? null;
              return load.isPassedOn && asked?.length !== 0
                  ? [{ ...load, names: asked }]
                  : [];
          })
        : loads;
}

export function questionOf({ file, names }: AskedFile): string {
    return sourceFile(file).isList && names !== null
        ? `${file} ${names.join(' ')}`
        : file;
}

export function loadedBy(asked: AskedFile): readonly AskedFile[] {
    return askedBy(asked).flatMap(({ address, names }) => {
        const file = fileAt(asked.file, address);
        return file === null ? [] : [{ file, names }];
    });
}

export function lateOf(file: string): readonly AskedFile[] {
    const { isAction, late } = sourceFile(file);
    return isAction
        ? []
        : late.flatMap((address) => {
              const found = fileAt(file, address);
              return found === null ? [] : [{ file: found, names: null }];
          });
}

export function shortName(file: string): string {
    return path.relative(WEB_FOLDER, file);
}

export function browserCode(
    starts: readonly string[],
    { withLate }: { readonly withLate: boolean },
): BrowserCode {
    const files = new Set<string>();
    const packages = new Map<string, string>();
    const seen = new Set<string>();
    const waiting: (AskedFile & { readonly way: string })[] = starts.map(
        (file) => ({ file, names: null, way: shortName(file) }),
    );
    for (let next = waiting.shift(); next; next = waiting.shift()) {
        const { file, way } = next;
        const question = questionOf(next);
        if (seen.has(question)) {
            continue;
        }
        seen.add(question);
        files.add(file);
        for (const { address } of askedBy(next)) {
            if (fileAt(file, address) === null && !packages.has(address)) {
                packages.set(address, way);
            }
        }
        const loaded = [...loadedBy(next), ...(withLate ? lateOf(file) : [])];
        waiting.push(
            ...loaded.map((one) => ({
                ...one,
                way: `${way} > ${shortName(one.file)}`,
            })),
        );
    }
    return { files, packages };
}

export function browserStarts(starts: readonly string[]): readonly string[] {
    const found = new Set<string>();
    const seen = new Set<string>();
    const waiting: AskedFile[] = starts.map((file) => ({ file, names: null }));
    for (let next = waiting.pop(); next; next = waiting.pop()) {
        const question = questionOf(next);
        if (sourceFile(next.file).isBrowser) {
            found.add(next.file);
        } else if (!seen.has(question)) {
            seen.add(question);
            waiting.push(...loadedBy(next), ...lateOf(next.file));
        }
    }
    return [...found];
}

export function sitePages(): readonly SitePage[] {
    return globSync('**/page.tsx', { cwd: PAGES })
        .filter((page) => !page.startsWith('(payload)'))
        .toSorted()
        .map((page) => {
            const folders = path.dirname(page).split(path.sep);
            const around = folders.flatMap((_, depth) =>
                BESIDE_A_PAGE.map((name) =>
                    path.join(PAGES, ...folders.slice(0, depth + 1), name),
                ),
            );
            return {
                name: path.dirname(page),
                starts: [path.join(PAGES, page), ...around.filter(existsSync)],
            };
        });
}
