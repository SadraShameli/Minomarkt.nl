import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

const FOLDER = path.join(import.meta.dirname, '../../docker');
const FILES =
    '-f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml';
const SERVICES = [
    'database',
    'medusa',
    'migrate',
    'redis',
    'render',
    'telemetry',
    'web',
    'worker',
];
const STORES = { database: 'postgres:', redis: 'redis:' } as const;
const BUILT = /^localhost\/\$\{APP_NAME\}\/[a-z]+:current$/u;
const TRAEFIK = /^traefik\.http\.(?:routers|services|middlewares)\.([^.=]+)/u;
const OF_THE_SERVER =
    /^\/(?:proc\/(?:meminfo|stat)|sys\/fs\/cgroup|usr\/share\/zoneinfo):\/host\/[a-z/]+:ro$/u;
const SHORT = /^[a-z0-9_]+$/u;

const Declared = z.record(
    z.string(),
    z
        .object({
            external: z.boolean().optional(),
            name: z.string().optional(),
        })
        .nullable(),
);

const Compose = z.object({
    name: z.string().optional(),
    services: z.record(
        z.string(),
        z.object({
            container_name: z.string().optional(),
            image: z.string().optional(),
            labels: z.array(z.string()).optional(),
            networks: z
                .union([
                    z.array(z.string()),
                    z.record(
                        z.string(),
                        z
                            .object({
                                aliases: z.array(z.string()).optional(),
                            })
                            .nullable(),
                    ),
                ])
                .optional(),
            volumes: z.array(z.string()).optional(),
        }),
    ),
    networks: Declared.optional(),
    volumes: Declared.optional(),
});

describe('the command of a deploy', () => {
    let command = '';

    beforeAll(async () => {
        const text = await readFile(path.join(FOLDER, 'README.md'), 'utf8');
        command = /^(compose -p .+)$/mu.exec(text)?.[1] ?? '';
    });

    it('is one that Dokploy accepts', () => {
        const [, ...later] = command.split(' && ');
        expect(command).not.toMatch(/[;|`$(){}\\]/u);
        expect(later).toHaveLength(4);
        for (const step of later) {
            expect(step).toMatch(/^docker compose -p <app> --env-file /u);
        }
    });

    it('stops who asks Medusa only once the tables are changed', () => {
        const done = command
            .split(' && ')
            .map((step) => step.split('.dokploy.yml ')[1]);
        expect(done.slice(2)).toEqual([
            'run --rm --no-deps -T migrate',
            'stop web worker',
            'up -d --wait --wait-timeout 600 --remove-orphans',
        ]);
    });

    it('reads the settings and both files at every step', () => {
        for (const step of command.split(' && ')) {
            expect(step).toContain(' --env-file docker/.env ');
            expect(step).toContain(` ${FILES} `);
        }
    });

    it('leaves the file of Dokploy unable to start anything alone', async () => {
        const stub = await readFile(
            path.join(FOLDER, 'docker-compose.dokploy.yml'),
            'utf8',
        );
        expect(stub).toContain('labels: []');
        expect(stub).not.toMatch(/\b(?:image|build|include|extends):/u);
    });
});

describe('the names on the server', () => {
    let production: z.infer<typeof Compose>;

    beforeAll(async () => {
        production = Compose.parse(
            Bun.YAML.parse(
                await readFile(
                    path.join(FOLDER, 'docker-compose.production.yml'),
                    'utf8',
                ),
            ),
        );
    });

    it('gives every service and image the name of the standard', () => {
        for (const [name, service] of Object.entries(production.services)) {
            expect(SERVICES).toContain(name);
            expect(service.container_name).toBeUndefined();
            const store = Object.entries(STORES).find(
                ([key, image]) =>
                    key === name || service.image?.startsWith(image),
            );
            if (store) {
                expect(name).toBe(store[0]);
                expect(service.image?.startsWith(store[1])).toBe(true);
            } else {
                expect(service.image).toMatch(BUILT);
            }
        }
    });

    it('gives every disk and network the name of the standard', () => {
        const { volumes = {}, networks = {}, services } = production;
        for (const [key, volume] of Object.entries(volumes)) {
            expect(key).toMatch(SHORT);
            expect(volume?.name).toBe(
                volume?.external ? `\${APP_NAME}_${key}` : undefined,
            );
        }
        for (const [key, network] of Object.entries(networks)) {
            expect(key).toMatch(SHORT);
            expect(network?.name).toBe(
                network?.external ? '${APP_NAME}' : undefined,
            );
        }
        for (const [name, service] of Object.entries(services)) {
            const mounts = service.volumes ?? [];
            const ofServer = mounts.filter((mount) => mount.startsWith('/'));
            expect(ofServer).toHaveLength(name === 'telemetry' ? 4 : 0);
            for (const mount of ofServer) {
                expect(mount).toMatch(OF_THE_SERVER);
            }
            for (const mount of mounts.filter(
                (each) => !ofServer.includes(each),
            )) {
                expect(Object.keys(volumes)).toContain(mount.split(':')[0]);
            }
            const aliases = Object.values(
                Array.isArray(service.networks) ? {} : (service.networks ?? {}),
            ).flatMap((network) => network?.aliases ?? []);
            for (const alias of aliases) {
                expect([`\${APP_NAME}-${name}`, `minomarkt-${name}`]).toContain(
                    alias,
                );
            }
        }
    });

    it('starts every name of Traefik with that of the app', () => {
        const names = Object.values(production.services)
            .flatMap((service) => service.labels ?? [])
            .flatMap((label) => TRAEFIK.exec(label)?.[1] ?? []);
        expect(names).not.toEqual([]);
        for (const name of names) {
            expect(name).toMatch(/^\$\{APP_NAME\}-[a-z-]+$/u);
        }
    });
});

describe('the figures of the shop', () => {
    it('need no setting and no program to release the shop', async () => {
        const production = await readFile(
            path.join(FOLDER, 'docker-compose.production.yml'),
            'utf8',
        );
        expect(production).not.toMatch(/\$\{(?:ALERT|GRAFANA)_\w+:\?/u);
        expect(production).not.toMatch(/^ {12}telemetry:$/mu);
    });
});

describe('the routes on the server', () => {
    let production: string;

    beforeAll(async () => {
        production = await readFile(
            path.join(FOLDER, 'docker-compose.production.yml'),
            'utf8',
        );
    });

    it('all let only Cloudflare in, before anything else', () => {
        const chains = [
            ...production.matchAll(/routers\.\S+\.middlewares=(\S+)/gu),
        ].map(([, chain]) => chain);
        expect(chains).toHaveLength(6);
        for (const chain of chains) {
            expect(chain).toMatch(
                /^\$\{APP_NAME\}-(?:grafana|staff|web)-cloudflare,/u,
            );
        }
    });

    it('take their hosts and addresses from the environment', () => {
        const hosts = [...production.matchAll(/Host\(`([^`]+)`\)/gu)].map(
            ([, host]) => host,
        );
        expect(new Set(hosts)).toEqual(
            new Set(['${DASHBOARD_HOST}', '${GRAFANA_HOST:-}', '${SITE_HOST}']),
        );
        expect(
            production.match(/sourcerange=\$\{CLOUDFLARE_ADDRESSES:\?/gu),
        ).toHaveLength(3);
        expect(production).not.toMatch(/\d+\.\d+\.\d+\.\d+\/\d+/u);
    });
});
