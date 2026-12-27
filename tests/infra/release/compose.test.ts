import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { StepCommand } from '@minomarkt/infra/release/step';
import { describe, expect, it } from 'vitest';

import {
    composeText,
    findService,
    networks,
    services,
} from './read-compose.ts';

const CONTRACT = resolve(
    import.meta.dirname,
    '../../../specs/001-nextjs-shop/contracts/machine-addresses.md',
);
const VALUES: Readonly<Record<string, string>> = {
    APP_NAME: 'invented',
    CERTIFICATE_RESOLVER: 'letsencrypt',
    DASHBOARD_HOST: 'staff.example.test',
    SECOND_HOST: 'second.example.test',
    SITE_HOST: 'shop.example.test',
};
const PHOTO_PATH = '/api/media/file/';
const MAY_BE_EMPTY = [
    'CERTIFICATE_RESOLVER',
    'SENTRY_DSN',
    'SENTRY_ORGANIZATION',
    'SENTRY_PROJECT',
    'SENTRY_READ_KEY',
    'TEST_RECEIVERS',
];
const COMPLETED = { condition: 'service_completed_successfully' };
const HEALTHY = { condition: 'service_healthy' };

function labelsOf(name: string): ReadonlyMap<string, string> {
    return new Map(
        findService(name).labels.map((label) => {
            const filled = label
                .replaceAll(
                    /(?<!\$)\$\{(\w+)[^}]*\}/g,
                    (_, setting: string) => VALUES[setting] ?? '',
                )
                .replaceAll('$$', () => '$');
            const end = filled.indexOf('=');
            return [filled.slice(0, end), filled.slice(end + 1)];
        }),
    );
}

const web = labelsOf('web');
const medusa = labelsOf('medusa');

function pathsOf(rule: string | undefined): readonly (string | undefined)[] {
    return [...(rule ?? '').matchAll(/PathPrefix\(`([^`]+)`\)/g)].map(
        ([, path]) => path,
    );
}

const staffPaths = pathsOf(
    medusa.get('traefik.http.routers.invented-staff.rule'),
);
const photoPaths = pathsOf(
    web.get('traefik.http.routers.invented-photos.rule'),
);

function redirect(name: string, address: string): string {
    const start = `traefik.http.middlewares.invented-${name}.redirectregex`;
    const replacement = web.get(`${start}.replacement`) ?? '';
    return address.replace(
        new RegExp(web.get(`${start}.regex`) ?? ''),
        replacement.replace('${1}', () => '$1'),
    );
}

describe('the staff address', () => {
    it('opens exactly the paths of the contract', () => {
        const row = readFileSync(CONTRACT, 'utf8')
            .split('\n')
            .find((line) => line.startsWith('| The staff address |'));
        const paths = [...(row ?? '').matchAll(/`(\/[^`]+)`/g)].map(
            ([, path]) => path,
        );
        expect(paths.toSorted()).toEqual([...staffPaths, ...photoPaths].sort());
        expect(photoPaths).toEqual([PHOTO_PATH]);
    });

    it.each([
        '/',
        '/api',
        '/api/media',
        '/health',
        '/hooks',
        '/internal',
        '/static',
        '/store',
    ])('closes %s', (path) => {
        expect(
            [...staffPaths, ...photoPaths].filter(
                (open) => open !== undefined && path.startsWith(open),
            ),
        ).toEqual([]);
    });

    it('reaches Medusa only at the staff host, with its safety headers', () => {
        const rules = [...medusa].filter(([name]) => name.endsWith('.rule'));
        expect(rules).toHaveLength(1);
        expect(rules[0]?.[1]).toMatch(/^Host\(`staff\.example\.test`\) && \(/);
        expect(
            medusa.get('traefik.http.routers.invented-staff.middlewares'),
        ).toBe('invented-staff,invented-staff-retry');
        for (const header of [
            'Strict-Transport-Security',
            'X-Content-Type-Options',
            'X-Frame-Options',
        ]) {
            expect(
                medusa.get(
                    `traefik.http.middlewares.invented-staff.headers.customresponseheaders.${header}`,
                ),
            ).toBeTruthy();
        }
    });
});

describe('the addresses of the site', () => {
    it('never tell the inside address of a page', () => {
        expect(
            web.get(
                'traefik.http.middlewares.invented-headers.headers.customresponseheaders.x-middleware-rewrite',
            ),
        ).toBe('');
        const routers = [...web]
            .filter(
                ([name, value]) =>
                    name.endsWith('.service') && value === 'invented-web',
            )
            .map(([name]) => name.replace(/\.service$/, ''));
        expect(routers).toHaveLength(2);
        for (const router of routers) {
            expect(web.get(`${router}.middlewares`)).toBe(
                'invented-headers,invented-retry',
            );
        }
    });

    it('go from www to the same page for good', () => {
        expect(
            web.get(
                'traefik.http.middlewares.invented-www.redirectregex.permanent',
            ),
        ).toBe('true');
        expect(redirect('www', 'https://www.shop.example.test/menu/?a=b')).toBe(
            'https://shop.example.test/menu/?a=b',
        );
    });

    it('go from the second domain to the shop for now', () => {
        expect(
            web.get(
                'traefik.http.middlewares.invented-second.redirectregex.permanent',
            ),
        ).toBe('false');
        expect(redirect('second', 'https://second.example.test/a/b?c=d')).toBe(
            'https://shop.example.test/',
        );
    });

    it('go from http to https on every host', () => {
        const rule = web.get('traefik.http.routers.invented-http.rule') ?? '';
        for (const host of [
            'shop.example.test',
            'www.shop.example.test',
            'second.example.test',
            'staff.example.test',
        ]) {
            expect(rule).toContain(`Host(\`${host}\`)`);
        }
        expect(web.get('traefik.http.routers.invented-http.middlewares')).toBe(
            'invented-https',
        );
    });
});

describe('who can reach what', () => {
    it('opens only the site and Medusa to the proxy, and no port', () => {
        const open = Object.entries(services)
            .filter(([, { labels }]) => labels.length > 0)
            .map(([name]) => name);
        expect(open.sort()).toEqual(['medusa', 'web']);
        for (const { ports } of Object.values(services)) {
            expect(ports).toEqual([]);
        }
    });

    it('gives only the programs that call outside a way out', () => {
        const outside = Object.entries(services)
            .filter(([, service]) => service.networks.includes('edge'))
            .map(([name]) => name);
        expect(outside.sort()).toEqual(['medusa', 'web', 'worker']);
        expect(networks.backend.internal).toBe(true);
    });

    it('keeps live and test apart in the proxy', () => {
        const names = Object.values(services)
            .flatMap(({ labels }) => labels)
            .filter((label) => label.startsWith('traefik.http.'));
        expect(names.length).toBeGreaterThan(0);
        for (const name of names) {
            expect(name).toMatch(
                /^traefik\.http\.(?:middlewares|routers|services)\.\$\{APP_NAME\}-/,
            );
        }
    });
});

describe('a release', () => {
    it('saves the data, changes the tables and then starts the programs', () => {
        expect(findService('save').depends_on).toEqual({ database: HEALTHY });
        expect(findService('migrate').depends_on).toEqual({
            redis: HEALTHY,
            save: COMPLETED,
        });
        for (const name of ['web', 'medusa', 'worker']) {
            expect(findService(name).depends_on).toEqual({
                migrate: COMPLETED,
            });
        }
    });

    it('looks at the shop when every program is healthy', () => {
        expect(findService('look').depends_on).toEqual({
            medusa: HEALTHY,
            render: HEALTHY,
            web: HEALTHY,
            worker: HEALTHY,
        });
        expect(findService('open-pages').depends_on).toEqual({
            look: COMPLETED,
        });
    });

    it('knows every command of step.ts', () => {
        const commands = Object.values(services)
            .filter(({ command }) => command.includes('infra/release/step.ts'))
            .map(({ command }) => command.at(-1));
        expect(commands.sort()).toEqual(Object.values(StepCommand).sort());
    });

    it('saves with the PostgreSQL of the database', () => {
        expect(findService('save').image).toBe(findService('database').image);
        expect(findService('database').volumes).toContain('saved:/saved');
    });

    it('gives the programs time to finish their work', () => {
        for (const name of ['database', 'medusa', 'worker']) {
            expect(findService(name).stop_grace_period).toBe('120s');
        }
    });

    it('starts what does one thing only once', () => {
        const once = Object.entries(services)
            .filter(([, { restart }]) => restart === 'no')
            .map(([name]) => name);
        expect(once.sort()).toEqual(['look', 'migrate', 'open-pages', 'save']);
    });
});

describe('the token of Sentry', () => {
    it('reaches only the build, as a secret', () => {
        expect(composeText.match(/SENTRY_AUTH_TOKEN/g)).toHaveLength(3);
        for (const { build, environment } of Object.values(services)) {
            expect(environment).not.toHaveProperty('SENTRY_AUTH_TOKEN');
            expect(build?.args ?? {}).not.toHaveProperty('SENTRY_AUTH_TOKEN');
        }
        expect(findService('web').build?.secrets).toEqual([
            'SENTRY_AUTH_TOKEN',
        ]);
    });
});

describe('a program that hangs', () => {
    it('can be ended by its health check', () => {
        for (const name of ['web', 'medusa', 'worker']) {
            expect(findService(name).init).toBe(true);
        }
    });
});

describe('the settings', () => {
    it('stop the release when one is missing', () => {
        const names = new Set(
            [...composeText.matchAll(/(?<!\$)\$\{(\w+)/g)].map(
                ([, name]) => name,
            ),
        );
        const required = new Set(
            [...composeText.matchAll(/(?<!\$)\$\{(\w+):\?/g)].map(
                ([, name]) => name,
            ),
        );
        expect([...names].filter((name) => !required.has(name)).sort()).toEqual(
            MAY_BE_EMPTY,
        );
    });

    it('reach only the programs that need them', () => {
        expect(findService('render').environment).not.toHaveProperty(
            'SETTINGS_KEY',
        );
        expect(findService('web').environment).not.toHaveProperty(
            'SETTINGS_KEY',
        );
        expect(findService('medusa').environment).not.toHaveProperty(
            'PAYLOAD_SECRET',
        );
    });
});
