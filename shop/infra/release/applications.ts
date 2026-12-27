const GIBIBYTE = 1024 ** 3;
const NANOSECONDS = 1_000_000_000;
const WATCH_SECONDS = 30;
const RESTART_SECONDS = 5;
const PROCESSES_PER_USER = 4096;
const PROXY_NETWORK = 'dokploy-network';

export const Place = {
    Live: 'live',
    Test: 'test',
} as const;

export type Place = (typeof Place)[keyof typeof Place];

export const Program = {
    Web: 'web',
    Medusa: 'medusa',
    Worker: 'worker',
    Render: 'render',
    Postgres: 'postgres',
    Redis: 'redis',
    Step: 'step',
} as const;

export type Program = (typeof Program)[keyof typeof Program];

export const RELEASED_PROGRAMS = [
    Program.Render,
    Program.Worker,
    Program.Medusa,
    Program.Web,
] as const;

export type ReleasedProgram = (typeof RELEASED_PROGRAMS)[number];

export const ShopImage = {
    Shop: 'shop',
    Render: 'render',
    Postgres: 'postgres',
} as const;

export type ShopImage = (typeof ShopImage)[keyof typeof ShopImage];

const REDIS_IMAGE = 'redis:8.12.2-trixie';
const IMAGE_OWNER = 'sadrashameli';

const IMAGES: Readonly<Record<Program, ShopImage | null>> = {
    web: ShopImage.Shop,
    medusa: ShopImage.Shop,
    worker: ShopImage.Shop,
    render: ShopImage.Render,
    postgres: ShopImage.Postgres,
    redis: null,
    step: ShopImage.Shop,
};

export const UpdateOrder = {
    StartFirst: 'start-first',
    StopFirst: 'stop-first',
} as const;

export type UpdateOrder = (typeof UpdateOrder)[keyof typeof UpdateOrder];

export const FailureAction = {
    Pause: 'pause',
    Rollback: 'rollback',
} as const;

export type FailureAction = (typeof FailureAction)[keyof typeof FailureAction];

export const StepCommand = {
    ChangeTables: 'change-tables',
    AskRender: 'ask render',
    AskWorker: 'ask worker',
    AskMedusa: 'ask medusa',
    AskWeb: 'ask web',
    OpenPages: 'open-pages',
} as const;

export type StepCommand = (typeof StepCommand)[keyof typeof StepCommand];

export const SAVE_SCHEDULE = 'save-before-release';

export const STAFF_PATHS = [
    '/app',
    '/admin',
    '/auth/user',
    '/auth/session',
    '/auth/token/refresh',
    '/auth/mfa',
    '/auth/verification',
] as const;

export const STAFF_PHOTO_PATH = '/api/media/file/';

export const CERTIFICATE_SETTING = 'CERTIFICATE_RESOLVER';

export const HostSetting = {
    Site: 'SITE_ADDRESS',
    Dashboard: 'DASHBOARD_ADDRESS',
    Second: 'SECOND_ADDRESS',
} as const;

export type HostSetting = (typeof HostSetting)[keyof typeof HostSetting];

const MAY_BE_EMPTY: readonly string[] = [
    'JOB_MONITORS',
    'MEDUSA_PUBLISHABLE_KEY',
    'RESTORE_ID',
    'RESTORE_REPLACES_DATA',
    'RESTORE_TO',
    'SENTRY_ORGANIZATION',
    'SENTRY_READ_KEY',
    'TEST_RECEIVERS',
];

export const WWW = 'www.';

const LOG_FILES = {
    Name: 'json-file',
    Options: { 'max-file': '3', 'max-size': '10m' },
} as const;

const HEADERS_ONLY_INSIDE = ['x-middleware-rewrite'] as const;

const SAFETY_HEADERS = {
    'Strict-Transport-Security': 'max-age=15811200',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
} as const;

export interface Address {
    readonly host: HostSetting;
    readonly middlewares?: readonly string[];
    readonly paths: readonly string[];
    readonly port: number;
    readonly prefix?: string;
}

interface Disk {
    readonly folder: string;
    readonly name: string;
}

interface ConfigFile {
    readonly path: string;
    readonly source: string;
}

interface HealthCheck {
    readonly Interval?: number;
    readonly Retries?: number;
    readonly StartPeriod?: number;
    readonly Test: readonly string[];
    readonly Timeout?: number;
}

export interface Schedule {
    readonly command: string;
    readonly cron: string;
    readonly isOn: boolean;
    readonly name: string;
}

export interface Application {
    readonly addresses: readonly Address[];
    readonly disks: readonly Disk[];
    readonly failure: FailureAction;
    readonly files: readonly ConfigFile[];
    readonly healthCheck: HealthCheck | null;
    readonly memoryBytes: number;
    readonly order: UpdateOrder;
    readonly program: Program;
    readonly schedules: readonly Schedule[];
    readonly settings: Readonly<Record<string, string>>;
    readonly start: readonly string[];
    readonly stopSeconds: number;
}

type Settings = Application['settings'];

export function nameOf(place: Place, program: Program): string {
    return `shop-${place}-${program}`;
}

export function networkOf(place: Place) {
    return {
        attachable: false,
        driver: 'overlay',
        internal: false,
        name: `shop-${place}`,
    } as const;
}

export function headerRules(place: Place) {
    const name = `shop-${place}-headers`;
    const staffName = `shop-${place}-staff-headers`;
    return {
        content: [
            'http:',
            '  middlewares:',
            `    ${name}:`,
            '      headers:',
            '        customResponseHeaders:',
            ...HEADERS_ONLY_INSIDE.map((header) => `          ${header}: ""`),
            `    ${staffName}:`,
            '      headers:',
            '        customResponseHeaders:',
            ...Object.entries(SAFETY_HEADERS).map(
                ([header, value]) => `          ${header}: "${value}"`,
            ),
            '',
        ].join('\n'),
        middleware: `${name}@file`,
        path: `dynamic/${name}.yml`,
        staffMiddleware: `${staffName}@file`,
    };
}

export function packageOf(image: ShopImage): string {
    return `${IMAGE_OWNER}/minomarkt-${image}`;
}

export function imageOf(program: Program, commit: string): string {
    const image = IMAGES[program];
    return image === null
        ? REDIS_IMAGE
        : `ghcr.io/${packageOf(image)}:${commit}`;
}

function kept(name: string): string {
    return `\${{environment.${name}}}`;
}

function keptAll(...names: readonly string[]): Settings {
    return Object.fromEntries(names.map((name) => [name, kept(name)]));
}

function inside(place: Place, program: Program, port: number): string {
    return `http://${nameOf(place, program)}:${port}`;
}

function databaseAddress(place: Place, name: string): string {
    const password = kept(`${name.toUpperCase()}_DATABASE_PASSWORD`);
    const host = nameOf(place, Program.Postgres);
    return `postgres://${name}:${password}@${host}:5432/${name}`;
}

function redisAddress(place: Place): string {
    const host = nameOf(place, Program.Redis);
    return `redis://default:${kept('REDIS_PASSWORD')}@${host}:6379`;
}

function sharedSettings(place: Place): Settings {
    return {
        ...keptAll('SHOP_MODE', 'SITE_KEY'),
        REDIS_URL: redisAddress(place),
    };
}

function siteSettings(place: Place): Settings {
    return {
        ...sharedSettings(place),
        ...keptAll(
            'ALTCHA_SECRET',
            'DASHBOARD_ADDRESS',
            'MEDUSA_PUBLISHABLE_KEY',
            'PAYLOAD_SECRET',
            'SHOP_CHECK_KEY',
            'SITE_ADDRESS',
            'TEST_RECEIVERS',
        ),
        MEDUSA_URL: inside(place, Program.Medusa, 9000),
        PAYLOAD_DATABASE_URL: databaseAddress(place, 'payload'),
        PHOTOS_FOLDER: '/photos',
        RENDER_URL: inside(place, Program.Render, 4000),
        SITE_URL: inside(place, Program.Web, 3000),
    };
}

function medusaSettings(place: Place): Settings {
    return {
        ...sharedSettings(place),
        ...keptAll(
            'ALTCHA_SECRET',
            'COOKIE_SECRET',
            'DASHBOARD_ADDRESS',
            'JWT_SECRET',
            'MFA_ENCRYPTION_KEY',
            'PERSON_KEY',
            'SENTRY_ORGANIZATION',
            'SENTRY_READ_KEY',
            'SETTINGS_KEY',
            'SITE_ADDRESS',
            'TEST_RECEIVERS',
        ),
        MEDUSA_DATABASE_URL: databaseAddress(place, 'medusa'),
        MONITOR_DATABASE_URL: databaseAddress(place, 'monitor'),
        RENDER_URL: inside(place, Program.Render, 4000),
        SITE_URL: inside(place, Program.Web, 3000),
    };
}

function onlyByRelease(name: string, command: string): Schedule {
    return { command, cron: '0 0 1 1 *', isOn: false, name };
}

export function describeApplications(place: Place): readonly Application[] {
    const photos: Disk = { folder: '/photos', name: `shop-${place}-photos` };
    const measurements: Disk = {
        folder: '/measurements',
        name: `shop-${place}-measurements`,
    };
    const { middleware, staffMiddleware } = headerRules(place);
    const middlewares = [middleware];
    const measuring: Settings = { MEASUREMENTS_FOLDER: measurements.folder };
    const usual = {
        addresses: [],
        disks: [],
        failure: FailureAction.Rollback,
        files: [],
        healthCheck: null,
        order: UpdateOrder.StartFirst,
        schedules: [],
        stopSeconds: 30,
    } satisfies Partial<Application>;

    return [
        {
            ...usual,
            addresses: [
                {
                    host: HostSetting.Site,
                    middlewares,
                    paths: ['/'],
                    port: 3000,
                },
                ...(place === Place.Live
                    ? [
                          {
                              host: HostSetting.Site,
                              middlewares,
                              paths: ['/'],
                              port: 3000,
                              prefix: WWW,
                          },
                          {
                              host: HostSetting.Second,
                              middlewares,
                              paths: ['/'],
                              port: 3000,
                          },
                      ]
                    : []),
                {
                    host: HostSetting.Dashboard,
                    middlewares,
                    paths: [STAFF_PHOTO_PATH],
                    port: 3000,
                },
            ],
            disks: [photos, measurements],
            memoryBytes: 1.5 * GIBIBYTE,
            program: Program.Web,
            settings: { ...siteSettings(place), ...measuring },
            start: ['infra/docker/start.sh', 'web'],
        },
        {
            ...usual,
            addresses: [
                {
                    host: HostSetting.Dashboard,
                    middlewares: [staffMiddleware],
                    paths: STAFF_PATHS,
                    port: 9000,
                },
            ],
            disks: [measurements],
            memoryBytes: 1.5 * GIBIBYTE,
            program: Program.Medusa,
            settings: {
                ...medusaSettings(place),
                ...measuring,
                ...keptAll('JOB_MONITORS'),
                WORKER_MODE: 'server',
            },
            start: ['infra/docker/start.sh', 'medusa'],
            stopSeconds: 120,
        },
        {
            ...usual,
            disks: [measurements],
            memoryBytes: GIBIBYTE,
            order: UpdateOrder.StopFirst,
            program: Program.Worker,
            settings: {
                ...medusaSettings(place),
                ...measuring,
                ...keptAll('JOB_MONITORS'),
                DASHBOARD: 'off',
            },
            start: ['infra/docker/start.sh', 'worker'],
            stopSeconds: 120,
        },
        {
            ...usual,
            memoryBytes: 1.5 * GIBIBYTE,
            program: Program.Render,
            settings: {
                ...sharedSettings(place),
                SITE_URL: inside(place, Program.Web, 3000),
            },
            start: [],
        },
        {
            ...usual,
            disks: [
                {
                    folder: '/var/lib/postgresql',
                    name: `shop-${place}-database`,
                },
                photos,
            ],
            failure: FailureAction.Pause,
            memoryBytes: 2 * GIBIBYTE,
            order: UpdateOrder.StopFirst,
            program: Program.Postgres,
            schedules: [
                {
                    command: 'backup.sh',
                    cron: '0 1 * * *',
                    isOn: true,
                    name: 'save-database',
                },
                {
                    command: 'photos.sh save',
                    cron: '15 * * * *',
                    isOn: true,
                    name: 'save-photos',
                },
                {
                    command: 'restore-test.sh',
                    cron: '30 4 1 1,4,7,10 *',
                    isOn: true,
                    name: 'restore-test',
                },
                onlyByRelease(SAVE_SCHEDULE, 'backup.sh && photos.sh save'),
            ],
            settings: keptAll(
                'COPIES_KEY',
                'COPIES_KNOWN_HOSTS',
                'MEDUSA_DATABASE_PASSWORD',
                'MONITOR_DATABASE_PASSWORD',
                'PAYLOAD_DATABASE_PASSWORD',
                'PGBACKREST_REPO1_CIPHER_PASS',
                'PGBACKREST_REPO1_PATH',
                'PGBACKREST_REPO1_SFTP_HOST',
                'PGBACKREST_REPO1_SFTP_HOST_PORT',
                'PGBACKREST_REPO1_SFTP_HOST_USER',
                'POSTGRES_PASSWORD',
                'RESTIC_PASSWORD',
                'RESTIC_REPOSITORY',
                'RESTORE_ID',
                'RESTORE_REPLACES_DATA',
                'RESTORE_TO',
            ),
            start: [],
            stopSeconds: 120,
        },
        {
            ...usual,
            disks: [{ folder: '/data', name: `shop-${place}-redis` }],
            failure: FailureAction.Pause,
            files: [
                {
                    path: '/usr/local/etc/redis/redis.conf',
                    source: 'redis/redis.conf',
                },
            ],
            healthCheck: {
                Interval: 10 * NANOSECONDS,
                Retries: 6,
                StartPeriod: 60 * NANOSECONDS,
                Test: ['CMD', 'redis-cli', '-e', 'ping'],
                Timeout: 5 * NANOSECONDS,
            },
            memoryBytes: 0.75 * GIBIBYTE,
            order: UpdateOrder.StopFirst,
            program: Program.Redis,
            settings: {
                ...keptAll('REDIS_PASSWORD'),
                REDISCLI_AUTH: kept('REDIS_PASSWORD'),
            },
            start: [
                'sh',
                '-c',
                'exec docker-entrypoint.sh redis-server /usr/local/etc/redis/redis.conf --requirepass "${REDIS_PASSWORD:?}"',
            ],
        },
        {
            ...usual,
            failure: FailureAction.Pause,
            healthCheck: { Test: ['NONE'] },
            memoryBytes: GIBIBYTE,
            order: UpdateOrder.StopFirst,
            program: Program.Step,
            schedules: Object.values(StepCommand).map((command) =>
                onlyByRelease(command, `bun infra/release/step.ts ${command}`),
            ),
            settings: {
                ...siteSettings(place),
                ...medusaSettings(place),
                WORKER_MODE: 'server',
            },
            start: ['sleep', 'infinity'],
            stopSeconds: 10,
        },
    ];
}

export function settingsText(settings: Settings): string {
    return Object.entries(settings)
        .map(([name, value]) => `${name}=${value}`)
        .join('\n');
}

export function wantedSettings(
    applications: readonly Application[],
): readonly string[] {
    const texts = applications.flatMap(({ settings }) =>
        Object.values(settings),
    );
    const used = texts.flatMap((text) =>
        [...text.matchAll(/\$\{\{environment\.(\w+)\}\}/g)].flatMap(
            ([, name]) => name ?? [],
        ),
    );
    const hosts = applications.flatMap(({ addresses }) =>
        addresses.map(({ host }) => host),
    );
    return [
        ...new Set([
            ...used,
            ...hosts,
            CERTIFICATE_SETTING,
        ]),
    ].sort();
}

export function missingSettings(
    applications: readonly Application[],
    given: Readonly<Record<string, string | undefined>>,
): readonly string[] {
    return wantedSettings(applications).filter((name) =>
        MAY_BE_EMPTY.includes(name) ? given[name] === undefined : !given[name],
    );
}

export function wwwRedirect(site: string) {
    const { hostname, origin } = new URL(site);
    const host = `${WWW}${hostname}`.replaceAll('.', '\\.');
    return {
        permanent: true,
        regex: `^https?://${host}(?::[0-9]+)?/(.*)`,
        replacement: `${origin}/\${1}`,
    };
}

export function secondDomainRedirect(secondAddress: string, site: string) {
    const host = new URL(secondAddress).hostname.replaceAll('.', '\\.');
    return {
        permanent: false,
        regex: `^https?://${host}(?::[0-9]+)?/.*`,
        replacement: `${new URL(site).origin}/`,
    };
}

export function swarmFields(place: Place, application: Application) {
    const { addresses, failure, healthCheck, order, program, stopSeconds } =
        application;
    const update = {
        Delay: 0,
        FailureAction: failure,
        MaxFailureRatio: 0,
        Monitor: WATCH_SECONDS * NANOSECONDS,
        Order: order,
        Parallelism: 1,
    };
    return {
        args: application.start,
        env: settingsText(application.settings),
        healthCheckSwarm: healthCheck,
        logDriverSwarm: LOG_FILES,
        memoryLimit: String(application.memoryBytes),
        networkSwarm: [
            {
                Aliases: [nameOf(place, program)],
                Target: networkOf(place).name,
            },
            ...(addresses.length > 0 ? [{ Target: PROXY_NETWORK }] : []),
        ],
        replicas: 1,
        restartPolicySwarm: {
            Condition: 'any',
            Delay: RESTART_SECONDS * NANOSECONDS,
            MaxAttempts: 0,
        },
        rollbackConfigSwarm: { ...update, FailureAction: FailureAction.Pause },
        stopGracePeriodSwarm: stopSeconds * NANOSECONDS,
        ulimitsSwarm: [
            {
                Hard: PROCESSES_PER_USER,
                Name: 'nproc',
                Soft: PROCESSES_PER_USER,
            },
        ],
        updateConfigSwarm: update,
    };
}
