import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, extname, join, posix, relative, resolve } from 'node:path';

import { builtName, type ImageMap } from './image-map.ts';

const CODE = new Set(['.js', '.mjs', '.mts', '.ts', '.tsx']);
const EXPLANATION = '.md';
const PACKAGES = 'node_modules/';
const BUILT_IN = new Set([...builtinModules, 'bun']);
const TEXT = `'([^']+)'`;
const HERE = String.raw`(?:import\.meta\.dirname|__dirname)`;
const NAMED_TEXT = new RegExp(String.raw`const (\w+)(?:: \w+)? = ${TEXT}`, 'g');
const NAMED_FOLDER = new RegExp(
    String.raw`const (\w+) = (?:join|resolve)\(\s*${HERE},\s*${TEXT}`,
    'g',
);
const READ_HERE = new RegExp(
    String.raw`(?:join|resolve)\(\s*${HERE},\s*${TEXT}`,
    'g',
);
const READ_NAMED = new RegExp(
    String.raw`(?:join|resolve)\(\s*([A-Z_]+),\s*${TEXT}`,
    'g',
);
const READ_WHERE_STARTED =
    /(?:join|resolve)\(\s*process\.cwd\(\),\s*(?:'([^']+)'|(\w+))/g;
const READ_BY_ADDRESS = new RegExp(
    String.raw`new URL\(\s*${TEXT},\s*import\.meta\.url`,
    'g',
);

interface Config {
    readonly compilerOptions?: {
        readonly paths?: Readonly<Record<string, readonly string[]>>;
    };
    readonly extends?: string;
}

interface Manifest {
    readonly devDependencies?: Readonly<Record<string, string>>;
    readonly name?: string;
    readonly dependencies?: Readonly<Record<string, string>>;
}

function packageOf(name: string): string {
    return name
        .split('/')
        .slice(0, name.startsWith('@') ? 2 : 1)
        .join('/');
}

export class ImportFollower {
    readonly #configs = new Map<string, readonly string[]>();
    readonly #faults = new Set<string>();
    readonly #image: ImageMap;
    readonly #nearby = new Map<string, string | null>();
    readonly #seen = new Set<string>();
    readonly #shop: string;
    readonly #texts = new Map<string, string>();

    constructor(shop: string, image: ImageMap) {
        this.#shop = realpathSync(shop);
        this.#image = image;
    }

    get faults(): readonly string[] {
        return [...this.#faults].toSorted();
    }

    follow(start: string): this {
        if (this.#image.placesOf(start).length === 0) {
            this.#faults.add(`${start} is started, and is not in the image`);
        }
        const waiting = [start];
        for (
            let path = waiting.pop();
            path !== undefined;
            path = waiting.pop()
        ) {
            if (!this.#seen.has(path) && CODE.has(extname(path))) {
                this.#seen.add(path);
                waiting.push(...this.#lookAt(path));
            }
        }
        return this;
    }

    #lookAt(path: string): readonly string[] {
        const text = readFileSync(join(this.#shop, path), 'utf8');
        const loader = extname(path) === '.tsx' ? 'tsx' : 'ts';
        const next: string[] = [];
        for (const { path: name } of new Bun.Transpiler({
            loader,
        }).scanImports(text)) {
            if (BUILT_IN.has(name) || /^(?:node|bun):/.test(name)) {
                continue;
            }
            const found = this.#find(path, name);
            if (found === null) {
                this.#faults.add(`${path} needs ${name}, which nobody finds`);
            } else if (found.startsWith('..') || found.includes(PACKAGES)) {
                this.#needPackage(path, name);
            } else {
                this.#needFile(path, name, found);
                next.push(found);
            }
        }
        if (loader === 'tsx' && !this.#isBuilt(path)) {
            this.#needConfigs(path);
        }
        for (const read of this.#readsOf(path, text)) {
            this.#needRead(path, read);
        }
        return next;
    }

    #find(path: string, name: string): string | null {
        try {
            const found = Bun.resolveSync(
                name,
                dirname(join(this.#shop, path)),
            );
            return relative(this.#shop, found);
        } catch {
            return null;
        }
    }

    #isAtSamePlace(from: string, to: string): boolean {
        const wanted = relative(dirname(from), to);
        const targets = this.#image.placesOf(to);
        return this.#image
            .placesOf(from)
            .some((place) =>
                [wanted, builtName(wanted)].some((step) =>
                    targets.includes(posix.join(dirname(place), step)),
                ),
            );
    }

    #needFile(path: string, name: string, found: string): void {
        if (name.startsWith('.')) {
            if (!this.#isAtSamePlace(path, found)) {
                this.#faults.add(`${path} needs ${found}`);
            }
            return;
        }
        if (this.#isShortPath(path, name)) {
            this.#needConfigs(path);
        } else {
            this.#needPackage(path, name);
        }
        const places = this.#image.placesOf(found);
        if (places.length === 0) {
            this.#faults.add(`${path} needs ${found}`);
        }
    }

    #readJson<Shape>(path: string): Shape {
        const text =
            this.#texts.get(path) ??
            readFileSync(join(this.#shop, path), 'utf8');
        this.#texts.set(path, text);
        return JSON.parse(text) as Shape;
    }

    #nearest(path: string, name: string): string | null {
        const wanted = join(dirname(path), name);
        const known = this.#nearby.get(wanted);
        if (known !== undefined) {
            return known;
        }
        const found = this.#findNearest(path, name);
        this.#nearby.set(wanted, found);
        return found;
    }

    #findNearest(path: string, name: string): string | null {
        for (let folder = dirname(path); ; folder = dirname(folder)) {
            const file = join(folder, name);
            if (existsSync(join(this.#shop, file))) {
                return file;
            }
            if (folder === '.') {
                return null;
            }
        }
    }

    #needPackage(path: string, name: string): void {
        const manifest = this.#nearest(path, 'package.json');
        const {
            dependencies = {},
            devDependencies = {},
            name: ownName,
        } = manifest === null ? {} : this.#readJson<Manifest>(manifest);
        const isThere =
            manifest !== null && this.#image.placesOf(manifest).length > 0;
        const isKnown =
            packageOf(name) === ownName ||
            packageOf(name) in dependencies ||
            (this.#image.hasDevPackages && packageOf(name) in devDependencies);
        if (!isThere || !isKnown) {
            this.#faults.add(
                `${path} needs the package ${packageOf(name)}, which ${manifest ?? 'nobody'} does not bring into the image`,
            );
        }
    }

    #isBuilt(path: string): boolean {
        return this.#image
            .placesOf(path)
            .some((place) => place.includes('/.medusa/server/'));
    }

    #configOf(path: string): string | null {
        const own = this.#isBuilt(path)
            ? this.#nearest(path, 'tsconfig.server.json')
            : null;
        return own ?? this.#nearest(path, 'tsconfig.json');
    }

    #configsOf(path: string): readonly string[] {
        const known = this.#configs.get(path);
        if (known !== undefined) {
            return known;
        }
        const configs = this.#findConfigs(path);
        this.#configs.set(path, configs);
        return configs;
    }

    #findConfigs(path: string): readonly string[] {
        const configs: string[] = [];
        let config = this.#configOf(path);
        while (config !== null) {
            configs.push(config);
            const parent = this.#readJson<Config>(config).extends;
            config =
                parent === undefined ? null : join(dirname(config), parent);
        }
        return configs;
    }

    #isShortPath(path: string, name: string): boolean {
        const paths = this.#configsOf(path)
            .map(
                (config) =>
                    this.#readJson<Config>(config).compilerOptions?.paths,
            )
            .find((known) => known !== undefined);
        return Object.keys(paths ?? {}).some((pattern) =>
            pattern.endsWith('*')
                ? name.startsWith(pattern.slice(0, -1))
                : name === pattern,
        );
    }

    #needConfigs(path: string): void {
        for (const config of this.#configsOf(path)) {
            if (this.#image.placesOf(config).length === 0) {
                this.#faults.add(`${path} needs ${config}`);
            }
        }
    }

    #readsOf(path: string, text: string): readonly string[] {
        const here = dirname(path);
        const started = dirname(this.#nearest(path, 'package.json') ?? '.');
        const texts = new Map(
            [...text.matchAll(NAMED_TEXT)].map(([, name, value]) => [
                name,
                value,
            ]),
        );
        const folders = new Map(
            [...text.matchAll(NAMED_FOLDER)].map(([, name, value = '']) => [
                name,
                join(here, value),
            ]),
        );
        return [
            ...[...text.matchAll(READ_HERE)].map(([, value = '']) =>
                join(here, value),
            ),
            ...[...text.matchAll(READ_BY_ADDRESS)].flatMap(([, value = '']) =>
                value.startsWith('.') ? [join(here, value)] : [],
            ),
            ...[...text.matchAll(READ_NAMED)].flatMap(
                ([, name, value = '']) => {
                    const folder = folders.get(name);
                    return folder === undefined ? [] : [join(folder, value)];
                },
            ),
            ...[...text.matchAll(READ_WHERE_STARTED)].flatMap(
                ([, value, name]) => {
                    const step = value ?? texts.get(name);
                    return step === undefined ? [] : [join(started, step)];
                },
            ),
        ];
    }

    #needRead(path: string, read: string): void {
        const whole = resolve(this.#shop, read);
        const isAbove = !relative(whole, join(this.#shop, path)).startsWith(
            '..',
        );
        if (isAbove || read.includes(PACKAGES) || !existsSync(whole)) {
            return;
        }
        const files = statSync(whole).isDirectory()
            ? [
                  ...new Bun.Glob('**/*').scanSync({
                      cwd: whole,
                      onlyFiles: true,
                  }),
              ].map((file) => join(read, file))
            : [read];
        for (const file of files) {
            const isRead =
                !file.includes(PACKAGES) &&
                !file.endsWith(EXPLANATION) &&
                !this.#image.isIgnored(file);
            if (isRead && !this.#isAtSamePlace(path, file)) {
                this.#faults.add(`${path} reads ${file}`);
            }
        }
    }
}
