import { basename } from 'node:path';

import { Counter } from './counted.ts';
import { readLines } from './lines.ts';
import { Machine } from './machines.ts';
import { BROWSER_TESTS, findTests, SHOP_FOLDER } from './missing.ts';

export const Phase = {
    Prepare: 'prepare',
    Types: 'types',
    Rules: 'rules',
    Unit: 'unit',
    Images: 'images',
    Running: 'running',
} as const;

export type Phase = (typeof Phase)[keyof typeof Phase];

export const PHASES = Object.values(Phase);

export interface Step {
    readonly byHand?: string;
    readonly command?: readonly [string, ...string[]];
    readonly counter?: Counter;
    readonly folder?: string;
    readonly id: string;
    readonly isAlwaysRun?: true;
    readonly isGate?: true;
    readonly longestMinutes?: number;
    readonly name: string;
    readonly needs?: readonly string[];
    readonly part: number;
    readonly settings?: Readonly<Record<string, string>>;
    readonly wantedSettings?: readonly string[];
}

export interface Job {
    readonly containersGb?: number;
    readonly id: string;
    readonly isEverywhere?: true;
    readonly isMeasured?: true;
    readonly isWithShop?: true;
    readonly machines: readonly Machine[];
    readonly memoryGb: number;
    readonly phase: Phase;
    readonly steps: readonly Step[];
}

export const RESULTS = '.local/final-round';
export const RELEASE_SETTINGS = '.env.release';
export const MOLLIE_NAMES = ['MOLLIE_TEST_KEY'] as const;

export const MOST_GB = 7;
export const BUILD_GB = 6;
export const TESTS_PROJECT = 'TESTS_PROJECT';

const SHOP_CONTAINERS_GB = 4.25;
const DATABASES_GB = 0.75;

export function folderOf(job: string): string {
    return `${RESULTS}/${job}`;
}

export function countFileOf(job: string, step: string): string {
    return `${folderOf(job)}/${step}.json`;
}

export const PARTS: ReadonlyMap<number, string> = new Map([
    [1, 'De images zijn te bouwen, starten en zijn gezond'],
    [2, 'Geldcontroles, met de nep-Mollie en met Mollie in testmodus'],
    [3, 'De 112 voorbeeldmandjes naast de huidige winkel'],
    [4, 'Controle van de code'],
    [5, 'Tests van losse onderdelen en van Medusa'],
    [6, 'Alle verhalen in de browser'],
    [7, '50 mensen bestellen tegelijk'],
    [8, 'Snelheid'],
    [9, 'Toetsenbord, schermlezer en leesbaarheid'],
    [10, 'Oude adressen'],
    [11, 'Gegevens voor Google per pagina'],
    [12, 'Alles dicht wat dicht moet zijn'],
    [13, 'Bij Dokploy en op de pc, op het woord van de eigenaar'],
    [14, 'De printkoppeling'],
    [15, 'Wat alleen te zien is als het draait'],
]);

const MONEY = 'tests/money';
const MONEY_WITH_MOLLIE = `${MONEY}/real`;
const MONEY_KILLS = `${MONEY}/kills`;

const ACCESSIBILITY = `${BROWSER_TESTS}/design-base/accessibility.spec.ts`;
const CLOSED = ['closed', 'confirm', 'limits', 'sign-in'].map(
    (name) => `${BROWSER_TESTS}/access/${name}.spec.ts`,
);
const CONNECTOR = `${BROWSER_TESTS}/printing/connector.spec.ts`;
const OLD_ADDRESSES = ['old-addresses', 'renames', 'unknown'].map(
    (name) => `${BROWSER_TESTS}/findability/${name}.spec.ts`,
);
const PAGE_SPEED = `${BROWSER_TESTS}/menu/speed.spec.ts`;
const STRUCTURED_DATA = `${BROWSER_TESTS}/findability/structured-data.spec.ts`;

const TESTS_OF_OTHER_PARTS: ReadonlySet<string> = new Set([
    ACCESSIBILITY,
    ...CLOSED,
    CONNECTOR,
    ...OLD_ADDRESSES,
    PAGE_SPEED,
    STRUCTURED_DATA,
]);

const Project = {
    ComputerChromium: 'computer chromium',
    ComputerWebKit: 'computer webkit',
    PhoneChromium: 'phone chromium',
    PhoneWebKit: 'phone webkit',
    StaffSignIn: 'staff sign-in',
    WholeShop: 'whole shop',
} as const;

type Project = (typeof Project)[keyof typeof Project];

const ALL_BROWSERS = [
    Project.PhoneChromium,
    Project.ComputerChromium,
    Project.PhoneWebKit,
    Project.ComputerWebKit,
] as const;
const CHROMIUM = [Project.PhoneChromium, Project.ComputerChromium] as const;

const ANYWHERE = [Machine.Pc, Machine.Mac] as const;
const UNIT_PIECES = 4;
const MEDUSA_PIECES = 6;
const UNIT_WORKERS = 2;
const BROWSER_WORKERS = 2;
const WITHOUT_WEBKIT =
    'Alleen als WebKit niet start: loop de 14 verhalen met de hand na in Safari, op een iPhone en een Mac, en schrijf per verhaal de uitkomst op.';

const TYPES = [
    'bash',
    '-c',
    'bun check --no-script --no-pretty; root=$?; bun --bun turbo run typecheck --only --continue --concurrency=1 && exit $root',
] as const;

function readingsIn(job: string): string {
    return `${folderOf(job)}/current-shop.json`;
}

function compareCarts(job: string): string {
    const readings = readingsIn(job);
    return `
: "\${CURRENT_SHOP_FOLDER:?Zet in shop/.env.local de map van de huidige winkel}"
bun tests/carts/compare.ts export \\
    | wp --path="$CURRENT_SHOP_FOLDER" \\
        --require="$PWD/tests/carts/current-shop.php" \\
        example-carts read >${readings} \\
    && bun tests/carts/compare.ts ${readings}
`;
}

function script(name: string, ...parameters: readonly string[]) {
    return ['bun', 'run', name, ...parameters] as const;
}

function browserStep(
    job: string,
    step: Omit<Step, 'command' | 'counter' | 'needs' | 'settings'>,
    files: readonly string[] | null,
    projects: readonly Project[],
): Step {
    return {
        ...step,
        command: script(
            'test:e2e',
            ...(files ?? []),
            ...projects.map((project) => `--project=${project}`),
            '--no-deps',
            `--workers=${BROWSER_WORKERS}`,
            '--reporter=list,json,html',
            `--output=${folderOf(job)}/${step.id}`,
        ),
        counter: Counter.Playwright,
        ...(files === null ? {} : { needs: files }),
        settings: {
            PLAYWRIGHT_HTML_OPEN: 'never',
            PLAYWRIGHT_HTML_OUTPUT_DIR: `${folderOf(job)}/${step.id}-html`,
            PLAYWRIGHT_JSON_OUTPUT_FILE: countFileOf(job, step.id),
        },
    };
}

function vitestStep(
    job: string,
    step: Omit<Step, 'command' | 'counter'>,
    name: string,
    ...parameters: readonly string[]
): Step {
    return {
        ...step,
        command: script(
            name,
            ...parameters,
            '--reporter=minimal',
            '--reporter=json',
            `--outputFile.json=${countFileOf(job, step.id)}`,
        ),
        counter: Counter.Vitest,
    };
}

function shopJob(
    id: string,
    steps: readonly Step[],
    more: Pick<Job, 'isMeasured'> = {},
): Job {
    return {
        containersGb: SHOP_CONTAINERS_GB,
        id,
        isWithShop: true,
        machines: ANYWHERE,
        memoryGb: MOST_GB,
        phase: Phase.Running,
        steps: [
            {
                command: ['bun', 'infra/final-round/image/main.ts'],
                id: `${id}-image`,
                isAlwaysRun: true,
                isGate: true,
                name: `Alle programma’s draaien op deze versie (${id})`,
                part: 1,
            },
            browserStep(
                id,
                {
                    id: `${id}-staff`,
                    isAlwaysRun: true,
                    name: `Medewerkers loggen in (${id})`,
                    part: 6,
                },
                null,
                [Project.StaffSignIn],
            ),
            ...steps,
        ],
        ...more,
    };
}

function flowsJob(
    project: Project,
    flows: readonly string[],
    byHand?: string,
): Job {
    const id = project.replace(' ', '-');
    return shopJob(id, [
        browserStep(
            id,
            {
                ...(byHand === undefined ? {} : { byHand }),
                id: `${id}-flows`,
                longestMinutes: 120,
                name: `Alle verhalen (${project})`,
                part: 6,
            },
            flows,
            [project],
        ),
    ]);
}

function ruleJob(id: string, name: string, memoryGb: number): Job {
    return {
        id: id.replace(':', '-'),
        machines: ANYWHERE,
        memoryGb,
        phase: Phase.Rules,
        steps: [
            { command: script(id), id: id.replace(':', '-'), name, part: 4 },
        ],
    };
}

function inPieces(
    pieces: number,
    makeJob: (id: string, shard: string) => Job,
    name: string,
): readonly Job[] {
    return Array.from({ length: pieces }, (_, place) =>
        makeJob(`${name}-${place + 1}`, `--shard=${place + 1}/${pieces}`),
    );
}

function unitJob(id: string, shard: string): Job {
    return {
        id,
        machines: ANYWHERE,
        memoryGb: 4,
        phase: Phase.Unit,
        steps: [
            vitestStep(
                id,
                { id, name: `Losse onderdelen (${id})`, part: 5 },
                'test',
                shard,
                `--maxWorkers=${UNIT_WORKERS}`,
            ),
        ],
    };
}

function medusaJob(
    id: string,
    step: Omit<Step, 'command' | 'counter' | 'id' | 'settings'>,
    ...parameters: readonly string[]
): Job {
    return {
        containersGb: DATABASES_GB,
        id,
        machines: ANYWHERE,
        memoryGb: 6,
        phase: Phase.Running,
        steps: [
            vitestStep(
                id,
                {
                    ...step,
                    id,
                    settings: { [TESTS_PROJECT]: `shop-tests-${id}` },
                },
                'test:integration',
                ...parameters,
            ),
        ],
    };
}

function killsJob(shop: string): Job {
    const job = 'money-kills';
    return {
        containersGb: DATABASES_GB,
        id: job,
        machines: ANYWHERE,
        memoryGb: 6,
        phase: Phase.Running,
        steps: findTests(MONEY_KILLS, shop).map((file) => {
            const id = `${job}-${basename(file, '.test.ts')}`;
            return vitestStep(
                job,
                {
                    id,
                    longestMinutes: 480,
                    name: `Een programma dat stopt voor elke schrijfactie (${id})`,
                    needs: [file],
                    part: 2,
                    settings: { [TESTS_PROJECT]: `shop-tests-${id}` },
                },
                'test:integration',
                file,
                '--maxWorkers=1',
            );
        }),
    };
}

export function describeJobs(shop = SHOP_FOLDER): readonly Job[] {
    const flows = findTests(BROWSER_TESTS, shop).filter(
        (file) => !TESTS_OF_OTHER_PARTS.has(file),
    );
    return [
        {
            id: 'prepare',
            isEverywhere: true,
            machines: ANYWHERE,
            memoryGb: 3,
            phase: Phase.Prepare,
            steps: [
                {
                    command: ['bun', 'install', '--frozen-lockfile'],
                    id: 'install',
                    name: 'Precies de pakketten van bun.lock',
                    part: 4,
                },
                {
                    command: ['bun', 'infra/final-round/ready.ts'],
                    id: 'ready',
                    name: 'Alles staat klaar voor de ronde',
                    part: 1,
                },
                {
                    command: script('make-files'),
                    id: 'make-files',
                    name: 'Bestanden maken',
                    part: 4,
                },
                {
                    command: [
                        'bun',
                        '--bun',
                        'payload',
                        'generate:types',
                        '--disable-transpile',
                    ],
                    folder: 'apps/web',
                    id: 'payload-types',
                    name: 'Typen van Payload maken',
                    part: 4,
                    settings: {
                        MEDUSA_PUBLISHABLE_KEY: 'pk_only_to_make_types',
                    },
                },
            ],
        },
        {
            id: 'typecheck',
            machines: ANYWHERE,
            memoryGb: 6,
            phase: Phase.Types,
            steps: [
                { command: TYPES, id: 'typecheck', name: 'Typen', part: 4 },
            ],
        },
        ruleJob('lint', 'Regels voor de code', 4),
        ruleJob('format:check', 'Opmaak van de code', 2),
        ruleJob('stylelint', 'Regels voor stijlbestanden', 2),
        ruleJob('knip', 'Ongebruikte code', 4),
        ...inPieces(UNIT_PIECES, unitJob, 'unit'),
        {
            containersGb: BUILD_GB,
            id: 'images',
            isEverywhere: true,
            machines: ANYWHERE,
            memoryGb: MOST_GB,
            phase: Phase.Images,
            steps: [
                {
                    command: ['bun', 'infra/final-round/images/main.ts'],
                    id: 'images',
                    longestMinutes: 60,
                    name: 'De images van deze versie bouwen',
                    part: 1,
                },
            ],
        },
        {
            id: 'carts',
            machines: [Machine.Mac],
            memoryGb: 2,
            phase: Phase.Running,
            steps: [
                {
                    command: [
                        'bash',
                        '-o',
                        'pipefail',
                        '-c',
                        compareCarts('carts'),
                    ],
                    id: 'carts',
                    name: 'Elk bedrag gelijk aan de huidige winkel',
                    part: 3,
                },
            ],
        },
        medusaJob(
            'money',
            {
                longestMinutes: 120,
                name: 'Met de nep-Mollie, ook als die zwijgt of weigert',
                needs: [MONEY],
                part: 2,
            },
            MONEY,
            `--exclude=${MONEY_WITH_MOLLIE}/**`,
            `--exclude=${MONEY_KILLS}/**`,
        ),
        killsJob(shop),
        medusaJob(
            'money-with-mollie',
            {
                longestMinutes: 60,
                name: 'Met Mollie zelf, in testmodus',
                needs: [MONEY_WITH_MOLLIE],
                part: 2,
                wantedSettings: MOLLIE_NAMES,
            },
            MONEY_WITH_MOLLIE,
        ),
        ...inPieces(
            MEDUSA_PIECES,
            (id, shard) =>
                medusaJob(
                    id,
                    {
                        longestMinutes: 120,
                        name: `Tegen een draaiende Medusa (${id})`,
                        needs: ['tests/integration', 'tests/telegram'],
                        part: 5,
                    },
                    'tests/integration',
                    'tests/telegram',
                    shard,
                ),
            'medusa',
        ),
        flowsJob(Project.PhoneChromium, flows),
        flowsJob(Project.PhoneWebKit, flows, WITHOUT_WEBKIT),
        flowsJob(Project.ComputerChromium, flows),
        flowsJob(Project.ComputerWebKit, flows, WITHOUT_WEBKIT),
        shopJob('small-parts', [
            browserStep(
                'small-parts',
                {
                    id: 'accessibility',
                    name: 'Toetsenbord en leesbaarheid van het frame',
                    part: 9,
                },
                [ACCESSIBILITY],
                ALL_BROWSERS,
            ),
            browserStep(
                'small-parts',
                {
                    id: 'structured-data',
                    name: 'Verplichte velden per soort pagina',
                    part: 11,
                },
                [STRUCTURED_DATA],
                [Project.ComputerChromium],
            ),
            browserStep(
                'small-parts',
                {
                    id: 'closed',
                    name: 'Gesloten adressen, rollen en limieten',
                    part: 12,
                },
                CLOSED,
                CHROMIUM,
            ),
            browserStep(
                'small-parts',
                {
                    id: 'connector',
                    name: 'De koppeling met een nep-printer',
                    part: 14,
                },
                [CONNECTOR],
                [Project.ComputerChromium],
            ),
        ]),
        shopJob('whole-shop', [
            browserStep(
                'whole-shop',
                {
                    id: 'old-addresses',
                    name: 'Hoe een oud adres verder gaat, met verzonnen adressen',
                    part: 10,
                },
                OLD_ADDRESSES,
                [Project.ComputerChromium],
            ),
            browserStep(
                'whole-shop',
                {
                    id: 'whole-shop',
                    longestMinutes: 90,
                    name: 'Wat de hele winkel verandert, één voor één',
                    part: 6,
                },
                null,
                [Project.WholeShop],
            ),
        ]),
        shopJob(
            'speed',
            [
                browserStep(
                    'speed',
                    {
                        id: 'page-speed',
                        name: 'Snelheid van de pagina’s',
                        part: 8,
                    },
                    [PAGE_SPEED],
                    [Project.PhoneChromium],
                ),
                {
                    command: [
                        'bun',
                        'infra/final-round/page-speed/main.ts',
                        'today',
                    ],
                    id: 'speed-of-today',
                    isAlwaysRun: true,
                    name: 'De huidige winkel meten, om mee te vergelijken',
                    part: 8,
                },
                {
                    command: ['bun', 'infra/final-round/page-speed/main.ts'],
                    id: 'pages-beside-today',
                    name: 'Pagina’s niet langzamer dan de huidige winkel',
                    part: 8,
                },
                {
                    command: script('test:load', 'tests/load/cart.js'),
                    id: 'cart-speed',
                    name: 'Winkelmandje twee keer zo snel',
                    needs: ['tests/load/cart.js'],
                    part: 8,
                },
                {
                    command: script('test:load', 'tests/load/checkout.ts'),
                    id: 'checkout-speed',
                    name: 'Afrekenen binnen 0,32 seconden per vraag',
                    needs: ['tests/load/checkout.ts'],
                    part: 8,
                },
                {
                    command: ['bun', 'tests/load/fill-stock.ts'],
                    id: 'few-portions',
                    isAlwaysRun: true,
                    name: 'Een gerecht met weinig porties',
                    needs: ['tests/load/fill-stock.ts'],
                    part: 7,
                },
                {
                    command: script('test:load', 'tests/load/ordering.js'),
                    id: 'ordering',
                    isAlwaysRun: true,
                    name: '50 bestellingen tegelijk',
                    needs: ['tests/load/ordering.js'],
                    part: 7,
                },
                {
                    command: ['bun', 'tests/load/check-after.ts'],
                    id: 'orders-counted',
                    name: 'Geen bestelling kwijt of dubbel',
                    needs: ['tests/load/check-after.ts'],
                    part: 7,
                },
            ],
            { isMeasured: true },
        ),
    ];
}

function handStep(
    part: number,
    id: string,
    name: string,
    byHand: string,
): Step {
    return { byHand, id, name, part };
}

function describeHandSteps(shop: string): readonly Step[] {
    return [
        handStep(
            8,
            'checkout-beside-today',
            'Afrekenen twee keer zo snel',
            'Meet het afrekenen in de winkel van de ronde, naast de huidige winkel.',
        ),
        handStep(
            9,
            'screen-reader',
            'Schermlezer',
            'Loop de 14 verhalen na met VoiceOver en NVDA.',
        ),
        handStep(
            10,
            'moved-addresses',
            'De hele lijst van oude adressen',
            'Bij een generale repetitie, met de verhuisde gegevens: MOVED_SHOP_ADDRESS=<adres van die winkel> bun run test:e2e tests/e2e/findability/old-addresses.spec.ts --project="computer chromium" --no-deps',
        ),
        handStep(
            11,
            'google-check',
            'Controle bij Google',
            'Zet van elke soort pagina de code in de test voor uitgebreide resultaten van Google.',
        ),
        handStep(
            13,
            'bad-version',
            'Een kapotte versie',
            'Zet een kapotte versie klaar. De winkel gaat vanzelf terug naar de vorige.',
        ),
        handStep(
            13,
            'backup',
            'Een back-up maken en terugzetten',
            'Laat Dokploy een back-up maken van de database en de foto’s, en zet die terug op de testplek. De winkel opent met dezelfde bestellingen en foto’s.',
        ),
        handStep(
            13,
            'day-under-load',
            'Een dag onder druk',
            'Op de pc, nooit op de server, met de grenzen van docker-compose.production.yml. Het geheugen blijft gelijk en binnen de grens, zonder herstart.',
        ),
        handStep(
            13,
            'first-release',
            'De eerste keer live',
            'Van test naar live met verzonnen gegevens. Elk programma zegt live, noindex is weg en een nieuwe taak draait meteen.',
        ),
        handStep(
            13,
            'worker-order',
            'De worker stopt eerst',
            'De oude worker is gestopt voordat de nieuwe start.',
        ),
        handStep(
            13,
            'restart-button',
            'De herstartknop',
            'De programma’s stoppen na elkaar en komen allemaal terug.',
        ),
        handStep(
            13,
            'large-photo',
            'Een foto van 19 MB',
            'Upload de foto via de site. Hij komt heel aan.',
        ),
        handStep(
            13,
            'staff-address',
            'Gesloten paden op het adres voor medewerkers',
            'Op de server zijn /static, /store, /internal, /hooks en /health dicht.',
        ),
        ...readLines(shop).map(({ from, number, todo, wanted }) =>
            handStep(
                15,
                `line-${number}`,
                `Regel ${number} van ${from}`,
                `${todo}. Goed is: ${wanted}.`,
            ),
        ),
    ];
}

export function describeSteps(shop = SHOP_FOLDER): readonly Step[] {
    return [
        ...describeJobs(shop).flatMap(({ steps }) => steps),
        ...describeHandSteps(shop),
    ];
}
