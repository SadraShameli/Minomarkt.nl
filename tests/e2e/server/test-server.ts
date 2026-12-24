import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

import { FILES, ROOT, SITE } from './run.ts';
import { shell } from './shell.ts';

const SOURCE = {
    shop: 'minomarkt-wordpress-1',
    web: 'minomarkt-nginx-1',
} as const;
const COMPOSE = path.join(ROOT, 'docker/development/e2e/compose.yaml');
const DOCKER_PREFIX = /^\/host_mnt(?=\/)/;
const PROJECT = 'minomarkt-e2e';
const PLACE = {
    certificate: '/etc/nginx/tls/development.crt',
    key: '/etc/nginx/tls/development.key',
    theme: '/var/www/html/wp-content/themes/minomarkt',
} as const;
const CHANGED_HERE = new Set([
    'MINO_CACHE_DISABLED',
    'MINO_ERROR_LOG',
    'MINO_MEASURE_HERE',
    'PATH',
    'PHP_INI_SCAN_DIR',
    'WP_DEBUG_LOG',
    'WP_ENVIRONMENT_TYPE',
]);
const container = z.tuple([
    z.object({
        Config: z.object({ Env: z.array(z.string()), Image: z.string() }),
        Mounts: z.array(
            z.object({ Destination: z.string(), Source: z.string() }),
        ),
        State: z.object({ Running: z.boolean() }),
    }),
]);

interface Source {
    environment: Readonly<Record<string, string>>;
    image: string;
    fileAt: (place: string) => string;
}

async function sourceOf(name: string): Promise<Source> {
    const [{ Config, Mounts, State }] = container.parse(
        JSON.parse(
            await shell('docker', ['container', 'inspect', name]),
        ) as unknown,
    );
    if (!State.Running) {
        throw new Error(`The local site is not running (${name}).`);
    }
    const environment = Object.fromEntries(
        Config.Env.map((line) => {
            const end = line.indexOf('=');

            return [line.slice(0, end), line.slice(end + 1)] as const;
        }).filter(([variable]) => !CHANGED_HERE.has(variable)),
    );

    return {
        environment,
        image: Config.Image,
        fileAt: (place) => {
            const mount = Mounts.find(
                ({ Destination }) => Destination === place,
            );
            if (!mount) {
                throw new Error(`${name} has nothing at ${place}.`);
            }

            return mount.Source.replace(DOCKER_PREFIX, '');
        },
    };
}

export class TestServer {
    private constructor(
        private readonly environment: Readonly<Record<string, string>>,
        private readonly site: string,
    ) {}

    public static async of(run: string): Promise<TestServer> {
        const [shop, web] = await Promise.all([
            sourceOf(SOURCE.shop),
            sourceOf(SOURCE.web),
        ]);
        if (shop.environment.WP_HOME !== SITE.origin) {
            throw new Error(`The local site is not ${SITE.origin}.`);
        }

        const site = shop.fileAt(PLACE.theme);

        return new TestServer(
            {
                ...web.environment,
                ...shop.environment,
                E2E_RECORDS: FILES.records,
                E2E_RUN: run,
                E2E_SHOP_IMAGE: shop.image,
                E2E_SITE: site,
                E2E_TLS_CERTIFICATE: web.fileAt(PLACE.certificate),
                E2E_TLS_KEY: web.fileAt(PLACE.key),
                E2E_WEB_IMAGE: web.image,
            },
            site,
        );
    }

    public async start(): Promise<number> {
        await this.stop();
        await mkdir(FILES.records, { recursive: true });
        await writeFile(FILES.server, '');
        await writeFile(FILES.notes, '');
        await this.compose(['up', '--detach', '--quiet-pull']);
        const address = await this.compose(['port', 'web', '443']);

        return z.coerce
            .number()
            .int()
            .positive()
            .parse(address.trim().split(':').at(-1));
    }

    public async stop(): Promise<void> {
        await this.compose(['down', '--volumes', '--timeout', '2']);
    }

    public async build(): Promise<string> {
        const [commit, manifest] = await Promise.all([
            shell('git', ['-C', this.site, 'rev-parse', 'HEAD']),
            readFile(path.join(this.site, 'dist/manifest.json')),
        ]);

        return `${commit.trim()} ${createHash('sha256').update(manifest).digest('hex')}`;
    }

    private compose(parameters: readonly string[]): Promise<string> {
        return shell(
            'docker',
            ['compose', '-p', PROJECT, '-f', COMPOSE, ...parameters],
            this.environment,
        );
    }
}

export async function askShop(...task: readonly string[]): Promise<unknown> {
    const output = await shell('docker', [
        'exec',
        `${PROJECT}-shop-1`,
        'wp',
        'eval-file',
        '/e2e/tool.php',
        ...task,
    ]);
    const answer = output.trimEnd().split('\n').at(-1) ?? '';

    return JSON.parse(answer) as unknown;
}
