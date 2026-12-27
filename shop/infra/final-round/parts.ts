import { Counter } from './counted.ts';
import { BROWSER_TESTS, findTests, SHOP_FOLDER } from './missing.ts';

export const Stage = {
    Prepare: 'prepare',
    Together: 'together',
    Shop: 'shop',
    TestShop: 'test shop',
    ByHand: 'by hand',
} as const;

export type Stage = (typeof Stage)[keyof typeof Stage];

const Lane = {
    Code: 'code',
    Medusa: 'medusa',
} as const;

type Lane = (typeof Lane)[keyof typeof Lane];

export interface Step {
    readonly byHand?: string;
    readonly command?: readonly [string, ...string[]];
    readonly counter?: Counter;
    readonly folder?: string;
    readonly id: string;
    readonly inTestMode?: true;
    readonly isAlwaysRun?: true;
    readonly isGate?: true;
    readonly lane?: Lane;
    readonly longestMinutes?: number;
    readonly name: string;
    readonly needs?: readonly string[];
    readonly settings?: Readonly<Record<string, string>>;
    readonly wantedSettings?: readonly string[];
    readonly part: number;
    readonly stage: Stage;
}

export const RESULTS = '.local/final-round';
export const TEST_SHOP_SETTINGS = '.env.release';
export const MOLLIE_NAMES = ['MOLLIE_TEST_KEY'] as const;
export const TEST_SHOP_NAMES = [
    'MEDUSA_DATABASE_URL',
    'MEDUSA_PUBLISHABLE_KEY',
    'MEDUSA_URL',
    'REDIS_URL',
    'RENDER_URL',
    'SHOP_MODE',
    'SITE_KEY',
    'SITE_URL',
] as const;

export function countFileOf(id: string): string {
    return `${RESULTS}/${id}.json`;
}

export const PARTS: ReadonlyMap<number, string> = new Map([
    [1, 'Het release-image start en is gezond'],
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
    [13, 'Op de server'],
    [14, 'De printkoppeling'],
]);

const MONEY = 'tests/money';
const MONEY_WITH_MOLLIE = `${MONEY}/real`;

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

const Browsers = {
    All: [
        'phone chromium',
        'computer chromium',
        'phone webkit',
        'computer webkit',
    ],
    Chromium: ['phone chromium', 'computer chromium'],
    Computer: ['computer chromium'],
    Phone: ['phone chromium'],
    StaffSignIn: ['staff sign-in'],
    WebKit: ['phone webkit', 'computer webkit'],
    WholeShop: ['whole shop'],
} as const;

const UNIT_WORKERS = 6;
const WORKERS = 4;
const WHOLE_ENGINE_MINUTES = 150;
const ON_THE_SERVER =
    'Alleen als deze computer een andere processor heeft dan de server: dan wordt het image nagebootst en is een te hoge tijd geen bewijs. Meet het dan op de testwinkel op de server en schrijf de tijden op.';

const READINGS = `${RESULTS}/current-shop.json`;
const COMPARE_CARTS = `
: "\${CURRENT_SHOP_FOLDER:?Zet in shop/.env.local de map van de huidige winkel}"
bun tests/carts/compare.ts export \\
    | wp --path="$CURRENT_SHOP_FOLDER" \\
        --require="$PWD/tests/carts/current-shop.php" \\
        example-carts read >${READINGS} \\
    && bun tests/carts/compare.ts ${READINGS}
`;

function script(name: string, ...parameters: readonly string[]) {
    return ['bun', 'run', name, ...parameters] as const;
}

function browserStep(
    step: Pick<
        Step,
        'byHand' | 'id' | 'isAlwaysRun' | 'longestMinutes' | 'name' | 'part'
    >,
    files: readonly string[] | null,
    browsers: readonly string[],
): Step {
    return {
        ...step,
        command: script(
            'test:e2e',
            ...(files ?? []),
            ...browsers.map((browser) => `--project=${browser}`),
            '--no-deps',
            `--workers=${WORKERS}`,
            '--reporter=list,json,html',
            `--output=${RESULTS}/${step.id}`,
        ),
        counter: Counter.Playwright,
        ...(files === null ? {} : { needs: files }),
        settings: {
            PLAYWRIGHT_HTML_OPEN: 'never',
            PLAYWRIGHT_HTML_OUTPUT_DIR: `${RESULTS}/${step.id}-html`,
            PLAYWRIGHT_JSON_OUTPUT_FILE: countFileOf(step.id),
        },
        stage: Stage.Shop,
    };
}

function vitestStep(
    step: Pick<
        Step,
        | 'id'
        | 'inTestMode'
        | 'lane'
        | 'longestMinutes'
        | 'name'
        | 'needs'
        | 'part'
        | 'wantedSettings'
    >,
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
            `--outputFile.json=${countFileOf(step.id)}`,
        ),
        counter: Counter.Vitest,
        stage: Stage.Together,
    };
}

function codeStep(
    id: string,
    name: string,
    command: Step['command'] = script(id),
): Step {
    return {
        command,
        id,
        lane: Lane.Code,
        name,
        part: 4,
        stage: Stage.Together,
    };
}

function handStep(
    part: number,
    id: string,
    name: string,
    byHand: string,
): Step {
    return { byHand, id, name, part, stage: Stage.ByHand };
}

export function describeSteps(shop = SHOP_FOLDER): readonly Step[] {
    const flows = findTests(BROWSER_TESTS, shop).filter(
        (file) => !TESTS_OF_OTHER_PARTS.has(file),
    );
    return [
        {
            command: ['bun', 'infra/final-round/ready.ts'],
            id: 'ready',
            name: 'Alles staat klaar voor de ronde',
            part: 1,
            stage: Stage.Prepare,
        },
        {
            command: script('make-files'),
            id: 'make-files',
            name: 'Bestanden maken',
            part: 4,
            stage: Stage.Prepare,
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
            settings: { MEDUSA_PUBLISHABLE_KEY: 'pk_only_to_make_types' },
            stage: Stage.Prepare,
        },
        {
            command: ['bun', 'infra/final-round/image/main.ts'],
            id: 'image',
            isGate: true,
            name: 'Alle programma’s draaien op deze versie',
            part: 1,
            stage: Stage.Shop,
        },
        vitestStep(
            {
                id: 'money',
                lane: Lane.Medusa,
                longestMinutes: 60,
                name: 'Met de nep-Mollie, ook als die zwijgt of weigert',
                needs: [MONEY],
                part: 2,
            },
            'test:integration',
            MONEY,
            `--exclude=${MONEY_WITH_MOLLIE}/**`,
        ),
        vitestStep(
            {
                id: 'money-with-mollie',
                inTestMode: true,
                lane: Lane.Medusa,
                longestMinutes: 60,
                name: 'Met Mollie zelf, in testmodus',
                needs: [MONEY_WITH_MOLLIE],
                part: 2,
                wantedSettings: MOLLIE_NAMES,
            },
            'test:integration',
            MONEY_WITH_MOLLIE,
        ),
        {
            command: ['bash', '-o', 'pipefail', '-c', COMPARE_CARTS],
            id: 'carts',
            name: 'Elk bedrag gelijk aan de huidige winkel',
            part: 3,
            stage: Stage.Together,
        },
        codeStep('typecheck', 'Typen', [
            'bash',
            '-c',
            'bun check; root=$?; bun --bun turbo run typecheck --only --continue && exit $root',
        ]),
        codeStep('lint', 'Regels voor de code'),
        codeStep('format:check', 'Opmaak van de code'),
        codeStep('stylelint', 'Regels voor stijlbestanden'),
        codeStep('knip', 'Ongebruikte code'),
        vitestStep(
            {
                id: 'unit',
                lane: Lane.Code,
                longestMinutes: 45,
                name: 'Losse onderdelen',
                part: 5,
            },
            'test',
            `--maxWorkers=${UNIT_WORKERS}`,
        ),
        vitestStep(
            {
                id: 'medusa',
                lane: Lane.Medusa,
                longestMinutes: 150,
                name: 'Tegen een draaiende Medusa',
                needs: ['tests/integration', 'tests/telegram'],
                part: 5,
            },
            'test:integration',
            'tests/integration',
            'tests/telegram',
        ),
        browserStep(
            {
                id: 'staff-sign-in',
                isAlwaysRun: true,
                name: 'Medewerkers loggen in',
                part: 6,
            },
            null,
            Browsers.StaffSignIn,
        ),
        browserStep(
            {
                id: 'chromium',
                longestMinutes: WHOLE_ENGINE_MINUTES,
                name: 'In Chromium',
                part: 6,
            },
            flows,
            Browsers.Chromium,
        ),
        browserStep(
            {
                byHand: 'Alleen als WebKit niet start: loop de 14 verhalen met de hand na in Safari, op een iPhone en een Mac, en schrijf per verhaal de uitkomst op.',
                id: 'webkit',
                longestMinutes: WHOLE_ENGINE_MINUTES,
                name: 'In WebKit (Safari)',
                part: 6,
            },
            flows,
            Browsers.WebKit,
        ),
        browserStep(
            {
                id: 'accessibility',
                name: 'Toetsenbord en leesbaarheid van het frame',
                part: 9,
            },
            [ACCESSIBILITY],
            Browsers.All,
        ),
        handStep(
            9,
            'screen-reader',
            'Schermlezer',
            'Loop de 14 verhalen na met VoiceOver en NVDA.',
        ),
        browserStep(
            {
                id: 'structured-data',
                name: 'Verplichte velden per soort pagina',
                part: 11,
            },
            [STRUCTURED_DATA],
            Browsers.Computer,
        ),
        handStep(
            11,
            'google-check',
            'Controle bij Google',
            'Zet van elke soort pagina de code in de test voor uitgebreide resultaten van Google.',
        ),
        browserStep(
            {
                id: 'closed',
                name: 'Gesloten adressen, rollen en limieten',
                part: 12,
            },
            CLOSED,
            Browsers.Chromium,
        ),
        browserStep(
            {
                id: 'connector',
                name: 'De koppeling met een nep-printer',
                part: 14,
            },
            [CONNECTOR],
            Browsers.Computer,
        ),
        {
            command: ['bun', 'infra/final-round/image/main.ts'],
            id: 'test-shop',
            inTestMode: true,
            wantedSettings: TEST_SHOP_NAMES,
            isGate: true,
            name: 'De testwinkel draait op deze versie',
            part: 7,
            stage: Stage.TestShop,
        },
        {
            command: ['bun', 'tests/load/fill-stock.ts'],
            id: 'few-portions',
            inTestMode: true,
            isAlwaysRun: true,
            name: 'Een gerecht met weinig porties',
            needs: ['tests/load/fill-stock.ts'],
            part: 7,
            stage: Stage.TestShop,
            wantedSettings: TEST_SHOP_NAMES,
        },
        {
            command: script('test:load', 'tests/load/ordering.js'),
            id: 'ordering',
            inTestMode: true,
            wantedSettings: TEST_SHOP_NAMES,
            name: '50 bestellingen tegelijk',
            needs: ['tests/load/ordering.js'],
            part: 7,
            stage: Stage.TestShop,
        },
        {
            command: ['bun', 'tests/load/check-after.ts'],
            id: 'orders-counted',
            inTestMode: true,
            wantedSettings: TEST_SHOP_NAMES,
            name: 'Geen bestelling kwijt of dubbel',
            needs: ['tests/load/check-after.ts'],
            part: 7,
            stage: Stage.TestShop,
        },
        {
            command: script('test:load', 'tests/load/cart.js'),
            byHand: ON_THE_SERVER,
            id: 'cart-speed',
            name: 'Winkelmandje twee keer zo snel',
            needs: ['tests/load/cart.js'],
            part: 8,
            stage: Stage.Shop,
        },
        {
            command: script('test:load', 'tests/load/checkout.ts'),
            byHand: ON_THE_SERVER,
            id: 'checkout-speed',
            name: 'Afrekenen binnen 0,32 seconden per vraag',
            needs: ['tests/load/checkout.ts'],
            part: 8,
            stage: Stage.Shop,
        },
        browserStep(
            {
                byHand: ON_THE_SERVER,
                id: 'page-speed',
                name: 'Snelheid van de pagina’s',
                part: 8,
            },
            [PAGE_SPEED],
            Browsers.Phone,
        ),
        {
            command: ['bun', 'infra/final-round/page-speed/main.ts', 'today'],
            id: 'speed-of-today',
            name: 'De huidige winkel meten, om mee te vergelijken',
            part: 8,
            stage: Stage.Shop,
        },
        {
            byHand: ON_THE_SERVER,
            command: ['bun', 'infra/final-round/page-speed/main.ts'],
            id: 'pages-beside-today',
            name: 'Pagina’s niet langzamer dan de huidige winkel',
            part: 8,
            stage: Stage.Shop,
        },
        browserStep(
            {
                id: 'old-addresses',
                name: 'Hoe een oud adres verder gaat, met verzonnen adressen',
                part: 10,
            },
            OLD_ADDRESSES,
            Browsers.Computer,
        ),
        handStep(
            10,
            'moved-addresses',
            'De hele lijst van oude adressen',
            'Bij een generale repetitie, met de verhuisde gegevens: MOVED_SHOP_ADDRESS=<adres van die winkel> bun run test:e2e tests/e2e/findability/old-addresses.spec.ts --project="computer chromium" --no-deps',
        ),
        browserStep(
            {
                id: 'whole-shop',
                longestMinutes: 90,
                name: 'Wat de hele winkel verandert, één voor één',
                part: 6,
            },
            null,
            Browsers.WholeShop,
        ),
        handStep(
            8,
            'checkout-beside-today',
            'Afrekenen twee keer zo snel',
            'Meet het afrekenen op het release-image, naast de huidige winkel.',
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
            'Het geheugen blijft gelijk en binnen de grens, zonder herstart.',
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
    ];
}
