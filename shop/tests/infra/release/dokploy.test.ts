import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import {
    DATABASE_COPIES,
    DATABASES,
    describeApplications,
    describeDatabase,
    headerRules,
    missingSettings,
    networkOf,
    Place,
    Program,
    secondDomainRedirect,
    type Service,
    STAFF_PATHS,
    STAFF_PHOTO_PATH,
    StepCommand,
    swarmFields,
    wantedSettings,
    wwwRedirect,
} from '@minomarkt/infra/release/applications';
import { makeApplications } from '@minomarkt/infra/release/make-applications';
import { PretendDokploy } from './pretend-dokploy.ts';

const COMMIT = 'a'.repeat(40);
const CONTRACT = resolve(
    import.meta.dirname,
    '../../../../specs/001-nextjs-shop/contracts/machine-addresses.md',
);

const ADDRESSES: Readonly<Record<string, string>> = {
    DASHBOARD_ADDRESS: 'https://staff.example.test',
    SECOND_ADDRESS: 'https://second.example.test',
    SHOP_MODE: 'test',
    SITE_ADDRESS: 'https://shop.example.test',
};

function fillIn(place: Place): string {
    return wantedSettings(describeApplications(place))
        .map((name) => `${name}=${ADDRESSES[name] ?? 'invented'}`)
        .join('\n');
}

function servicesOf(place: Place): readonly Service[] {
    return [describeDatabase(place), ...describeApplications(place)];
}

function describeOne(program: Program) {
    const found = servicesOf(Place.Live).find(
        (application) => application.program === program,
    );
    if (found === undefined) {
        throw new Error(`${program} is not in the list`);
    }
    return { found, swarm: swarmFields(Place.Live, found) };
}

function passesProxy(path: string): boolean {
    return [...STAFF_PATHS, STAFF_PHOTO_PATH].some((prefix) =>
        path.startsWith(prefix),
    );
}

let dokploy: PretendDokploy;

beforeEach(() => {
    dokploy = new PretendDokploy();
    dokploy.environment = fillIn(Place.Live);
});

function make(place: Place = Place.Live): Promise<void> {
    return makeApplications({
        commit: COMMIT,
        dokploy: dokploy.client,
        environmentId: 'invented',
        place,
        say: () => undefined,
    });
}

describe('the staff address', () => {
    it.each(Object.values(Place))('has its safety headers at %s', (place) => {
        const { content, staffMiddleware } = headerRules(place);
        for (const header of [
            'Strict-Transport-Security',
            'X-Content-Type-Options',
            'X-Frame-Options',
        ]) {
            expect(content).toContain(header);
        }
        const medusa = describeApplications(place).find(
            ({ program }) => program === Program.Medusa,
        );
        expect(medusa?.addresses).toEqual([
            expect.objectContaining({ middlewares: [staffMiddleware] }),
        ]);
    });
});

describe('the staff address', () => {
    it('opens exactly the paths of the contract', () => {
        const row = readFileSync(CONTRACT, 'utf8')
            .split('\n')
            .find((line) => line.startsWith('| The staff address |'));
        const paths = [...(row ?? '').matchAll(/`(\/[^`]+)`/g)].map(
            ([, path]) => path,
        );
        expect(paths.toSorted()).toEqual(
            [...STAFF_PATHS, STAFF_PHOTO_PATH].sort(),
        );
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
    ])(
        'closes %s and what is below it',
        (path) => {
            expect(passesProxy(path)).toBe(false);
            expect(passesProxy(`${path}/invented`)).toBe(false);
        },
    );

    it('reaches Medusa only through the listed paths', async () => {
        await make();
        const { domains } = dokploy.find('medusa');
        expect(domains.map(({ path }) => path)).toEqual([...STAFF_PATHS]);
        expect(new Set(domains.map(({ host }) => host))).toEqual(
            new Set(['staff.example.test']),
        );
    });

    it('lets a command in its terminal start as a server', () => {
        expect(describeOne(Program.Medusa).found.settings).toMatchObject({
            WORKER_MODE: 'server',
        });
    });

    it('reaches the site only for the photos', async () => {
        await make();
        const { domains } = dokploy.find('web');
        expect(
            domains.filter(({ host }) => host === 'staff.example.test'),
        ).toEqual([
            expect.objectContaining({ path: STAFF_PHOTO_PATH, port: 3000 }),
        ]);
    });

    it('refuses an address in Dokploy that is not in the list', async () => {
        await make();
        dokploy.find('medusa').domains.push({
            certificateType: 'custom',
            customCertResolver: 'invented',
            domainId: 'extra',
            enabled: true,
            host: 'staff.example.test',
            https: true,
            middlewares: [],
            path: '/static',
            port: 9000,
        });
        await expect(make()).rejects.toThrow('/static');
    });
});

describe('headers that are only for inside', () => {
    const rule = 'shop-live-headers@file';

    it('leave the shop on none of its domains', async () => {
        await make();
        const { domains } = dokploy.find('web');
        expect(domains.map(({ host }) => host)).toEqual([
            'shop.example.test',
            'second.example.test',
            'staff.example.test',
        ]);
        for (const { middlewares } of domains) {
            expect(middlewares).toEqual([rule]);
        }
        expect(
            Bun.YAML.parse(
                dokploy.proxyFiles.get('dynamic/shop-live-headers.yml') ?? '',
            ),
        ).toMatchObject({
            http: {
                middlewares: {
                    'shop-live-headers': {
                        headers: {
                            customResponseHeaders: {
                                'x-middleware-rewrite': '',
                            },
                        },
                    },
                },
            },
        });
    });

    it('have their rule before an address uses it', async () => {
        await make();
        const paths = dokploy.calls.map(({ path }) => path);
        expect(paths.indexOf('settings.updateTraefikFile')).toBeLessThan(
            paths.indexOf('domain.create'),
        );
    });

    it('get their rule on an address that was there already', async () => {
        await make();
        const [shop] = dokploy.find('web').domains;
        Object.assign(shop ?? {}, { middlewares: null });
        dokploy.calls.length = 0;
        await make();
        expect(shop?.middlewares).toEqual([rule]);
        expect(dokploy.called('domain.update')).toHaveLength(1);
        expect(dokploy.called('settings.updateTraefikFile')).toEqual([]);
    });
});

describe('how a program is replaced', () => {
    it.each([Program.Web, Program.Medusa, Program.Render])(
        'starts the new %s first and goes back by itself',
        (program) => {
            expect(describeOne(program).swarm.updateConfigSwarm).toMatchObject({
                FailureAction: 'rollback',
                Order: 'start-first',
            });
        },
    );

    it.each([Program.Worker, Program.Postgres, Program.Redis, Program.Step])(
        'never runs two of %s, also not while going back',
        (program) => {
            const { swarm } = describeOne(program);
            expect(swarm.updateConfigSwarm.Order).toBe('stop-first');
            expect(swarm.rollbackConfigSwarm.Order).toBe('stop-first');
        },
    );

    it('goes back by itself with the worker, not with stored data', () => {
        const failureOf = (program: Program) =>
            describeOne(program).swarm.updateConfigSwarm.FailureAction;
        expect(failureOf(Program.Worker)).toBe('rollback');
        expect(failureOf(Program.Postgres)).toBe('pause');
        expect(failureOf(Program.Redis)).toBe('pause');
    });

    it.each(servicesOf(Place.Live).map(({ program }) => program))(
        'gives %s the whole update config, limits and a new start',
        (program) => {
            const { swarm } = describeOne(program);
            for (const config of [
                swarm.updateConfigSwarm,
                swarm.rollbackConfigSwarm,
            ]) {
                expect(Object.keys(config).toSorted()).toEqual([
                    'Delay',
                    'FailureAction',
                    'MaxFailureRatio',
                    'Monitor',
                    'Order',
                    'Parallelism',
                ]);
            }
            expect(swarm.restartPolicySwarm).toMatchObject({
                Condition: 'any',
                MaxAttempts: 0,
            });
            expect(Number(swarm.memoryLimit)).toBeGreaterThanOrEqual(
                512 * 1024 ** 2,
            );
            expect(swarm.ulimitsSwarm).toHaveLength(1);
            expect(swarm.logDriverSwarm).toEqual({
                Name: 'json-file',
                Options: { 'max-file': '3', 'max-size': '10m' },
            });
        },
    );

    it('gives Medusa two minutes to stop', () => {
        expect(describeOne(Program.Medusa).swarm.stopGracePeriodSwarm).toBe(
            120_000_000_000,
        );
    });
});

describe('who can reach what', () => {
    const PROXY = 'dokploy-network';

    function networksOf(place: Place, program: Program): readonly string[] {
        const found = servicesOf(place).find(
            (application) => application.program === program,
        );
        if (found === undefined) {
            throw new Error(`${program} is not in the list`);
        }
        return swarmFields(place, found).networkSwarm.map(
            ({ Target }) => Target,
        );
    }

    it.each(Object.values(Place))(
        'lets only the site and Medusa of %s meet the proxy',
        (place) => {
            const own = networkOf(place).name;
            for (const program of Object.values(Program)) {
                const isPublic =
                    program === Program.Web || program === Program.Medusa;
                expect(networksOf(place, program)).toEqual(
                    isPublic ? [own, PROXY] : [own],
                );
            }
        },
    );

    it('gives live and test a network of their own', () => {
        expect(networkOf(Place.Live).name).not.toBe(networkOf(Place.Test).name);
        expect(networkOf(Place.Live).attachable).toBe(false);
    });

    it('tells no inside name on the network of the proxy', () => {
        const { swarm } = describeOne(Program.Medusa);
        expect(
            swarm.networkSwarm.find(({ Target }) => Target === PROXY),
        ).toEqual({ Target: PROXY });
    });

    it.each(Object.values(Place))(
        'asks a password at every store of %s',
        (place) => {
            const addresses = describeApplications(place).flatMap(
                ({ settings }) =>
                    Object.values(settings).filter((value) =>
                        /^(?:redis|postgres):/.test(value),
                    ),
            );
            expect(addresses.length).toBeGreaterThan(0);
            for (const address of addresses) {
                expect(address).toMatch(
                    /^\w+:\/\/\w+:\$\{\{environment\.\w+_PASSWORD\}\}@shop-/,
                );
                expect(address).toContain(`@shop-${place}-`);
            }
        },
    );

    it('starts Redis only with its password, as its own user', () => {
        const { found, swarm } = describeOne(Program.Redis);
        const [shell, , command] = found.start;
        expect(shell).toBe('sh');
        expect(command).toContain('exec docker-entrypoint.sh redis-server');
        expect(command).toContain('--requirepass "${REDIS_PASSWORD:?}"');
        expect(found.settings.REDISCLI_AUTH).toBe(
            '${{environment.REDIS_PASSWORD}}',
        );
        expect(swarm.healthCheckSwarm?.Test).toContain('-e');
    });

    it('does not make applications without the password of Redis', async () => {
        dokploy.environment = dokploy.environment.replace(
            /^REDIS_PASSWORD=.*$/m,
            '',
        );
        await expect(make()).rejects.toThrow('REDIS_PASSWORD');
        expect(dokploy.networks).toEqual([]);
    });

    it('makes the network once, before the first application', async () => {
        await make();
        await make();
        expect(dokploy.called('network.create')).toEqual([
            networkOf(Place.Live),
        ]);
        const paths = dokploy.calls.map(({ path }) => path);
        expect(paths.indexOf('network.create')).toBeLessThan(
            paths.indexOf('application.create'),
        );
    });

    it('refuses a network that others may join', async () => {
        dokploy.networks.push({ ...networkOf(Place.Live), attachable: true });
        await expect(make()).rejects.toThrow('shop-live');
        expect(dokploy.applications).toEqual([]);
    });
});

describe('the list for a new server', () => {
    it('makes every application with disks, schedules and settings', async () => {
        await make();
        expect(dokploy.applications.map(({ name }) => name)).toEqual(
            describeApplications(Place.Live).map(
                ({ program }) => `shop-live-${program}`,
            ),
        );
        expect(dokploy.find('web').mounts).toContainEqual(
            expect.objectContaining({ volumeName: 'shop-live-photos' }),
        );
        expect(dokploy.schedules.map(({ name }) => name)).toEqual(
            Object.values(StepCommand),
        );
    });

    it('makes one database service, without a way in from outside', async () => {
        await make();
        const [database, ...others] = dokploy.databases;
        expect(others).toEqual([]);
        expect(database).toMatchObject({
            databaseName: DATABASES[0],
            databaseUser: 'shop',
            dockerImage: expect.stringMatching(/^postgres:\d/),
            name: 'shop-live-postgres',
            networkSwarm: [
                { Aliases: ['shop-live-postgres'], Target: 'shop-live' },
            ],
        });
        expect(database).not.toHaveProperty('externalPort');
    });

    it('lets Dokploy copy both databases every hour and every night', async () => {
        await make();
        const copies = dokploy.databases.flatMap(({ backups }) => backups);
        expect(
            copies.map(({ customName, keepLatestCount }) => [
                customName,
                keepLatestCount,
            ]),
        ).toEqual([
            ['medusa-hourly', 48],
            ['medusa-nightly', 30],
            ['payload-hourly', 48],
            ['payload-nightly', 30],
        ]);
        for (const { database, destinationId, enabled } of copies) {
            expect(DATABASES).toContain(database);
            expect(destinationId).toBe('copies');
            expect(enabled).toBe(true);
        }
        expect(DATABASE_COPIES.map(({ schedule }) => schedule)).toEqual([
            '10 * * * *',
            '30 1 * * *',
        ]);
    });

    it('lets Dokploy copy the photos every night while the shop runs', async () => {
        await make();
        expect(dokploy.photoCopies).toEqual([
            expect.objectContaining({
                applicationId: dokploy.find('web').applicationId,
                enabled: true,
                keepLatestCount: 14,
                turnOff: false,
                volumeName: 'shop-live-photos',
            }),
        ]);
    });

    it.each([[[]], [[{ destinationId: 'one' }, { destinationId: 'two' }]]])(
        'makes nothing without exactly one place for copies: %j',
        async (destinations) => {
            dokploy.destinations = destinations;
            await expect(make()).rejects.toThrow('exactly one place');
            expect(dokploy.applications).toEqual([]);
        },
    );

    it('says it when a copy was changed in the panel', async () => {
        await make();
        const [copy] = dokploy.databases.flatMap(({ backups }) => backups);
        Object.assign(copy ?? {}, { keepLatestCount: 0 });
        await expect(make()).rejects.toThrow('medusa-hourly');
    });

    it('starts nothing', async () => {
        await make();
        expect(dokploy.called('application.deploy')).toEqual([]);
        expect(dokploy.called('schedule.runManually')).toEqual([]);
    });

    it('makes nothing twice', async () => {
        await make();
        const before = dokploy.calls.length;
        await make();
        expect(
            dokploy.calls
                .slice(before)
                .filter(({ path }) => path.endsWith('.create')),
        ).toEqual([]);
    });

    it('leaves the image of a released program to the release', async () => {
        await make();
        expect(dokploy.find('web').dockerImage).toBeNull();
        expect(dokploy.find('redis').dockerImage).toContain('redis:');
    });

    it('names a missing setting and never a value', async () => {
        dokploy.environment = dokploy.environment
            .replace(/^SITE_KEY=.*$/m, 'SITE_KEY=')
            .replaceAll('invented', 'very-private');
        const problem = await make().then(
            () => '',
            (error: unknown) => String(error),
        );
        expect(problem).toContain('SITE_KEY');
        expect(problem).not.toContain('very-private');
        expect(dokploy.applications).toEqual([]);
    });

    it('holds no value, only names of settings', () => {
        const applications = describeApplications(Place.Live);
        const secrets = applications.flatMap(({ settings }) =>
            Object.entries(settings).filter(([name]) =>
                /KEY|SECRET|PASS|TOKEN/.test(name),
            ),
        );
        expect(secrets.length).toBeGreaterThan(0);
        for (const [name, value] of secrets) {
            expect(value).toBe(`\${{environment.${name}}}`);
        }
    });

    it('keeps live and test apart', () => {
        const [live, test] = [Place.Live, Place.Test].map((place) =>
            describeApplications(place).flatMap((application) => [
                ...application.disks.map(({ name }) => name),
                ...swarmFields(place, application).networkSwarm.flatMap(
                    ({ Aliases = [] }) => Aliases,
                ),
            ]),
        );
        expect(live?.filter((name) => test?.includes(name))).toEqual([]);
    });

    it('wants the second domain only for the live shop', () => {
        const { SECOND_ADDRESS: _, ...given } = ADDRESSES;
        const isMissing = (place: Place) =>
            missingSettings(describeApplications(place), given).includes(
                'SECOND_ADDRESS',
            );
        expect(isMissing(Place.Live)).toBe(true);
        expect(isMissing(Place.Test)).toBe(false);
    });
});

describe('www in front of the address', () => {
    const { permanent, regex, replacement } = wwwRedirect(
        'https://shop.example.test',
    );
    const follow = (address: string) =>
        address.replace(
            new RegExp(regex),
            replacement.replace('${1}', () => '$1'),
        );

    it('goes to the same page for good', () => {
        expect(permanent).toBe(true);
        expect(follow('https://www.shop.example.test/menu/?a=b')).toBe(
            'https://shop.example.test/menu/?a=b',
        );
        expect(follow('https://www.shop.example.test/')).toBe(
            'https://shop.example.test/',
        );
    });

    it.each([
        'https://shop.example.test/www.shop.example.test/',
        'https://wwwxshop.example.test/',
    ])('leaves %s alone', (address) => {
        expect(follow(address)).toBe(address);
    });

    it('has a certificate of its own, only for the live shop', async () => {
        await make();
        expect(dokploy.find('web').domains).toContainEqual(
            expect.objectContaining({
                customCertResolver: 'invented',
                host: 'www.shop.example.test',
                https: true,
                path: '/',
            }),
        );
        expect(
            describeApplications(Place.Test).flatMap(({ addresses }) =>
                addresses.filter(({ prefix }) => prefix !== undefined),
            ),
        ).toEqual([]);
    });

    it('is added to a server that has only the second domain', async () => {
        await make();
        dokploy.find('web').redirects = dokploy
            .find('web')
            .redirects.filter(({ permanent: isForGood }) => !isForGood);
        await make();
        expect(dokploy.find('web').redirects).toHaveLength(2);
    });
});

describe('the second domain', () => {
    const { permanent, regex, replacement } = secondDomainRedirect(
        'https://second.example.test',
        'https://shop.example.test',
    );

    it('goes to the shop for now', () => {
        expect(permanent).toBe(false);
        expect(
            'https://second.example.test/a/b?c=d'.replace(
                new RegExp(regex),
                replacement,
            ),
        ).toBe('https://shop.example.test/');
    });

    it.each([
        'https://shop.example.test/',
        'https://shop.example.test/?from=https://second.example.test/',
        'https://secondxexample.test/',
    ])('leaves %s alone', (address) => {
        expect(new RegExp(regex).test(address)).toBe(false);
    });
});

describe('talking to Dokploy', () => {
    const away = () => new Response(null, { status: 502 });

    beforeEach(async () => {
        await make();
        dokploy.calls.length = 0;
    });

    it('asks a question again', async () => {
        let misses = 3;
        dokploy.interrupt = () => (misses-- > 0 ? away() : null);
        await dokploy.client.readApplication(
            dokploy.find('web').applicationId,
        );
        expect(dokploy.called('application.one')).toHaveLength(4);
    });

    it('stops asking when it is refused', async () => {
        dokploy.interrupt = () => new Response(null, { status: 401 });
        await expect(
            dokploy.client.readEnvironment('invented'),
        ).rejects.toThrow('refuses');
        expect(dokploy.calls).toHaveLength(1);
    });

    it('sends a start once and finds it without an answer', async () => {
        dokploy.afterwards = (path) =>
            path === 'application.deploy' ? away() : null;
        await dokploy.client.deploy(
            dokploy.find('web').applicationId,
            'one title',
        );
        expect(dokploy.called('application.deploy')).toHaveLength(1);
    });

    it('never sends a start again that did not arrive', async () => {
        dokploy.interrupt = (path) =>
            path === 'application.deploy' ? away() : null;
        await expect(
            dokploy.client.deploy(
                dokploy.find('web').applicationId,
                'one title',
            ),
        ).rejects.toThrow('never started');
        expect(dokploy.called('application.deploy')).toHaveLength(1);
    });

    it('starts a command once, also without an answer', async () => {
        dokploy.running.set(dokploy.find('step').appName, 'invented');
        dokploy.afterwards = (path) =>
            path === 'schedule.runManually' ? away() : null;
        const [schedule] = dokploy.schedules;
        await dokploy.client.runSchedule(schedule?.scheduleId ?? '', 1);
        expect(dokploy.called('schedule.runManually')).toHaveLength(1);
    });

    it('sees a command that failed behind a good answer', async () => {
        dokploy.running.set(dokploy.find('step').appName, 'invented');
        dokploy.runsCommand = () => false;
        const [schedule] = dokploy.schedules;
        await expect(
            dokploy.client.runSchedule(schedule?.scheduleId ?? '', 1),
        ).rejects.toThrow('failed');
    });
});
