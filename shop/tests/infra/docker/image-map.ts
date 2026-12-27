import { existsSync, readFileSync } from 'node:fs';
import { basename, join, posix } from 'node:path';

const CONTEXT = '/context';
const SHOP = '/shop';
const MEDUSA = 'apps/medusa/';
const MEDUSA_BUILD = `${MEDUSA}.medusa/server/`;
const MEDUSA_CONFIG = `${MEDUSA}tsconfig.server.json`;
const MADE_FOLDERS = /(?:^|\/)dist\//;
const TYPESCRIPT = /\.(m?)tsx?$/;

const Word = { Copy: 'COPY', From: 'FROM', Folder: 'WORKDIR' } as const;

interface Copy {
    readonly excludes: readonly string[];
    readonly from: string | null;
    readonly keepsParents: boolean;
    readonly sources: readonly string[];
    readonly target: string;
}

interface Stage {
    readonly base: string;
    readonly copies: Copy[];
    readonly lines: string[];
    readonly name: string;
    readonly places: Map<string, readonly string[]>;
}

function linesOf(text: string): readonly string[] {
    return text
        .replaceAll(/^\s*#.*\n/gm, '')
        .replaceAll(/\\\n/g, ' ')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '');
}

function copyOf(words: readonly string[], folder: string): Copy {
    const settings = words.filter((word) => word.startsWith('--'));
    const paths = words.filter((word) => !word.startsWith('--'));
    const valuesOf = (name: string) =>
        settings
            .filter((word) => word.startsWith(`--${name}=`))
            .map((word) => word.slice(name.length + 3));
    const from = valuesOf('from')[0] ?? null;
    const target = paths.at(-1) ?? '';
    const isFolder = target.endsWith('/') || target === '.';
    const place = posix.resolve(folder, target);
    return {
        excludes: valuesOf('exclude'),
        from,
        keepsParents: settings.includes('--parents'),
        sources: paths
            .slice(0, -1)
            .map((path) => posix.resolve(from === null ? CONTEXT : '/', path)),
        target: isFolder || paths.length > 2 ? `${place}/` : place,
    };
}

function stagesOf(text: string): readonly Stage[] {
    const stages: Stage[] = [];
    let folder = '/';
    for (const line of linesOf(text)) {
        const [word, ...words] = line.split(/\s+/);
        if (word === Word.From) {
            const [base = '', , name = 'last'] = words;
            folder =
                stages.find((stage) => stage.name === base) === undefined
                    ? '/'
                    : SHOP;
            stages.push({
                base,
                copies: [],
                lines: [],
                name,
                places: new Map(),
            });
        }
        if (word === Word.Folder) {
            folder = posix.resolve(folder, words[0] ?? '');
        }
        if (word === Word.Copy) {
            stages.at(-1)?.copies.push(copyOf(words, folder));
        }
        stages.at(-1)?.lines.push(`${folder}> ${line}`);
    }
    return stages;
}

function isExcluded(path: string, patterns: readonly string[]): boolean {
    const parts = path.split('/');
    return patterns.some((pattern) => {
        const glob = new Bun.Glob(pattern);
        return parts.some((_, end) =>
            glob.match(parts.slice(0, end + 1).join('/')),
        );
    });
}

function placeIn(copy: Copy, path: string): string | null {
    for (const source of copy.sources) {
        if (/[*?]/.test(source)) {
            if (new Bun.Glob(source).match(path)) {
                const kept = copy.keepsParents
                    ? path.slice(CONTEXT.length + 1)
                    : basename(path);
                return posix.join(copy.target, kept);
            }
            continue;
        }
        if (path === source) {
            const kept = copy.keepsParents
                ? path.slice(CONTEXT.length + 1)
                : basename(path);
            return copy.target.endsWith('/')
                ? posix.join(copy.target, kept)
                : copy.target;
        }
        const folder = source.endsWith('/') ? source : `${source}/`;
        if (path.startsWith(folder)) {
            const rest = path.slice(folder.length);
            if (!isExcluded(rest, copy.excludes)) {
                return posix.join(copy.target, rest);
            }
        }
    }
    return null;
}

export function builtName(path: string): string {
    return path.replace(TYPESCRIPT, '.$1js');
}

export class ImageMap {
    readonly hasDevPackages: boolean;
    readonly #ignored: readonly string[];
    readonly #notBuilt: readonly string[];
    readonly #stages: readonly Stage[];

    constructor(shop: string, dockerfile: string, stage?: string) {
        const all = stagesOf(readFileSync(join(shop, dockerfile), 'utf8'));
        const last = all.findIndex(({ name }) => name === stage);
        this.#stages = last === -1 ? all : all.slice(0, last + 1);
        this.hasDevPackages = last !== -1;
        this.#ignored = linesOf(
            readFileSync(join(shop, '.dockerignore'), 'utf8'),
        );
        this.#notBuilt = this.#readNotBuilt(shop);
    }

    placesOf(path: string): readonly string[] {
        const last = this.#stages.at(-1);
        return last === undefined ? [] : this.#placesAt(last, path);
    }

    isIgnored(path: string): boolean {
        return isExcluded(path, this.#ignored) && !MADE_FOLDERS.test(path);
    }

    #readNotBuilt(shop: string): readonly string[] {
        const file = join(shop, MEDUSA, 'tsconfig.json');
        const { exclude } = existsSync(file)
            ? (JSON.parse(readFileSync(file, 'utf8')) as {
                  exclude?: string[];
              })
            : {};
        return exclude ?? [];
    }

    #find(name: string): Stage | undefined {
        return this.#stages.find((stage) => stage.name === name);
    }

    #placesAt(stage: Stage, path: string): readonly string[] {
        const known = stage.places.get(path);
        if (known !== undefined) {
            return known;
        }
        const places = this.#findPlaces(stage, path);
        stage.places.set(path, places);
        return places;
    }

    #findPlaces(stage: Stage, path: string): readonly string[] {
        const base = this.#find(stage.base);
        const places =
            base === undefined ? [] : [...this.#placesAt(base, path)];
        for (const copy of stage.copies) {
            const from = copy.from === null ? undefined : this.#find(copy.from);
            const candidates =
                copy.from === null
                    ? isExcluded(path, this.#ignored)
                        ? []
                        : [`${CONTEXT}/${path}`]
                    : from === undefined
                      ? []
                      : this.#placesAt(from, path);
            for (const candidate of candidates) {
                const place = placeIn(copy, candidate);
                if (place !== null) {
                    places.push(place);
                }
            }
        }
        return [...new Set([...places, ...this.#madeAt(stage, path, places)])];
    }

    #madeAt(
        { lines }: Stage,
        path: string,
        places: readonly string[],
    ): readonly string[] {
        if (
            MADE_FOLDERS.test(path) &&
            lines.some((line) => line.includes('bun run make-files'))
        ) {
            return [`${SHOP}/${path}`];
        }
        const isBuildOfMedusa =
            path.startsWith(MEDUSA) &&
            places.length > 0 &&
            lines.some(
                (line) =>
                    line.startsWith(`${SHOP}/apps/medusa>`) &&
                    line.includes('bun run build'),
            );
        if (!isBuildOfMedusa) {
            return [];
        }
        if (path === MEDUSA_CONFIG) {
            return [`${SHOP}/${MEDUSA_BUILD}tsconfig.json`];
        }
        return TYPESCRIPT.test(path) &&
            !isExcluded(path.slice(MEDUSA.length), this.#notBuilt)
            ? [`${SHOP}/${MEDUSA_BUILD}${builtName(path.slice(MEDUSA.length))}`]
            : [];
    }
}
