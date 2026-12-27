import { BROWSER_TESTS, findTests, SHOP_FOLDER } from './missing.ts';

export const Stage = {
    Prepare: 'prepare',
    Together: 'together',
    Shop: 'shop',
    TestShop: 'test shop',
    ByHand: 'by hand',
} as const;

export type Stage = (typeof Stage)[keyof typeof Stage];

export interface Step {
    readonly byHand?: string;
    readonly command?: readonly [string, ...string[]];
    readonly folder?: string;
    readonly id: string;
    readonly inTestMode?: true;
    readonly isGate?: true;
    readonly lane?: string;
    readonly name: string;
    readonly needs?: readonly string[];
    readonly part: number;
    readonly stage: Stage;
}

export const RESULTS = '.local/final-round';

export const PARTS: ReadonlyMap<number, string> = new Map([
    [1, 'Het release-image start en is gezond'],
    [2, 'Geldcontroles met Mollie in testmodus'],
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

const MONEY_TESTS = [
    '1-order-and-pay',
    '2-messages',
    '3-cancel-and-refund',
    '4-rounding',
    '5-last-place',
    '6-order-change',
    '7-choices',
    '8-pay-in-the-shop',
    '9-expiry-and-vat',
    '10-stopped-change',
].map((name) => `tests/money/${name}.test.ts`);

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
const TEST_ORDER = `${BROWSER_TESTS}/checkout/test-order.spec.ts`;

const TESTS_OF_OTHER_PARTS: ReadonlySet<string> = new Set([
    ACCESSIBILITY,
    ...CLOSED,
    CONNECTOR,
    ...OLD_ADDRESSES,
    PAGE_SPEED,
    STRUCTURED_DATA,
    TEST_ORDER,
]);

const Browsers = {
    All: [
        'phone chromium',
        'computer chromium',
        'phone webkit',
        'computer webkit',
    ],
    Chromium: ['phone chromium', 'computer chromium'],
    Phone: ['phone chromium'],
    WebKit: ['phone webkit', 'computer webkit'],
} as const;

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
    step: Pick<Step, 'byHand' | 'id' | 'name' | 'part'>,
    files: readonly string[],
    browsers: readonly string[],
): Step {
    return {
        ...step,
        command: script(
            'test:e2e',
            ...files,
            ...browsers.map((browser) => `--project=${browser}`),
            `--output=${RESULTS}/${step.id}`,
        ),
        needs: files,
        stage: Stage.Shop,
    };
}

function codeStep(id: string, name: string): Step {
    return {
        command: script(id),
        id,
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
        {
            command: script('test:integration', 'tests/money'),
            id: 'money',
            inTestMode: true,
            lane: 'medusa',
            name: 'Geldcontroles 1 tot en met 8',
            needs: MONEY_TESTS,
            part: 2,
            stage: Stage.Together,
        },
        {
            command: ['bash', '-o', 'pipefail', '-c', COMPARE_CARTS],
            id: 'carts',
            name: 'Elk bedrag gelijk aan de huidige winkel',
            part: 3,
            stage: Stage.Together,
        },
        codeStep('typecheck', 'Typen'),
        codeStep('lint', 'Regels voor de code'),
        codeStep('format:check', 'Opmaak van de code'),
        codeStep('stylelint', 'Regels voor stijlbestanden'),
        codeStep('knip', 'Ongebruikte code'),
        {
            command: script('test'),
            id: 'unit',
            name: 'Losse onderdelen',
            part: 5,
            stage: Stage.Together,
        },
        {
            command: script(
                'test:integration',
                'tests/integration',
                'tests/telegram',
            ),
            id: 'medusa',
            lane: 'medusa',
            name: 'Tegen een draaiende Medusa',
            needs: ['tests/integration', 'tests/telegram'],
            part: 5,
            stage: Stage.Together,
        },
        browserStep(
            { id: 'chromium', name: 'In Chromium', part: 6 },
            flows,
            Browsers.Chromium,
        ),
        browserStep(
            {
                byHand: 'Alleen als WebKit niet start: loop de 14 verhalen met de hand na in Safari, op een iPhone en een Mac, en schrijf per verhaal de uitkomst op.',
                id: 'webkit',
                name: 'In WebKit (Safari)',
                part: 6,
            },
            flows,
            Browsers.WebKit,
        ),
        browserStep(
            {
                id: 'test-order',
                name: 'Testbestelling terwijl bestellen uit staat',
                part: 6,
            },
            [TEST_ORDER],
            ['computer chromium'],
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
                id: 'old-addresses',
                name: 'Elk oud adres opent de juiste pagina',
                part: 10,
            },
            OLD_ADDRESSES,
            Browsers.Phone,
        ),
        browserStep(
            {
                id: 'structured-data',
                name: 'Verplichte velden per soort pagina',
                part: 11,
            },
            [STRUCTURED_DATA],
            Browsers.Phone,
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
            Browsers.Phone,
        ),
        {
            command: ['bun', 'infra/final-round/image/main.ts'],
            id: 'test-shop',
            inTestMode: true,
            isGate: true,
            name: 'De testwinkel draait op deze versie',
            part: 7,
            stage: Stage.TestShop,
        },
        {
            command: script('test:load', 'tests/load/ordering.js'),
            id: 'ordering',
            inTestMode: true,
            name: '50 bestellingen tegelijk',
            needs: ['tests/load/ordering.js'],
            part: 7,
            stage: Stage.TestShop,
        },
        {
            command: ['bun', 'tests/load/check-after.ts'],
            id: 'orders-counted',
            inTestMode: true,
            name: 'Geen bestelling kwijt of dubbel',
            needs: ['tests/load/check-after.ts'],
            part: 7,
            stage: Stage.TestShop,
        },
        {
            command: script('test:load', 'tests/load/cart.js'),
            id: 'cart-speed',
            name: 'Winkelmandje twee keer zo snel',
            needs: ['tests/load/cart.js'],
            part: 8,
            stage: Stage.Shop,
        },
        {
            command: script('test:load', 'tests/load/checkout.ts'),
            id: 'checkout-speed',
            name: 'Afrekenen binnen 0,32 seconden per vraag',
            needs: ['tests/load/checkout.ts'],
            part: 8,
            stage: Stage.Shop,
        },
        browserStep(
            { id: 'page-speed', name: 'Snelheid van de pagina’s', part: 8 },
            [PAGE_SPEED],
            Browsers.Phone,
        ),
        {
            command: ['bun', 'infra/final-round/page-speed/main.ts'],
            id: 'pages-beside-today',
            name: 'Pagina’s niet langzamer dan de huidige winkel',
            needs: ['infra/final-round/page-speed/today.json'],
            part: 8,
            stage: Stage.Shop,
        },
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
            'restore',
            'Een back-up terugzetten',
            'Er is hoogstens 5 minuten kwijt en de winkel is binnen 2 uur open.',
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
        handStep(
            13,
            'watching',
            'De bewaking',
            'Zet de site uit. Binnen 5 minuten komt er een seintje via Telegram en e-mail. Zet daarna de map van Uptime Kuma terug.',
        ),
    ];
}
