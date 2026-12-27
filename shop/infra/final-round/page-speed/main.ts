import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { keptFolder } from '@minomarkt/infra/local/kept';

import {
    comparePages,
    isSameSetup,
    middleReading,
    Verdict,
} from './compare.ts';
import { type Addresses, measureShop } from './measure.ts';
import { PageName, Session, Visit } from './shapes.ts';

const TODAY = 'today';
const TODAY_FILE = path.join(keptFolder('final-round'), 'speed-of-today.json');
const CURRENT_SHOP = 'https://minomarkt.nl';
const TAKE_AGAIN =
    'Neem de metingen van de huidige winkel opnieuw op deze computer: bun infra/final-round/page-speed/main.ts today';

const ADDRESSES: Addresses = {
    [PageName.Home]: '/',
    [PageName.Order]: '/producten/',
    [PageName.Menu]: '/menu/',
    [PageName.Dish]: '/product/pizza-margherita/',
    [PageName.Cart]: '/cart/',
};

const INVENTED_DISH = '/product/pizza-zonnewijzer/';

const VISIT_NAMES = {
    [Visit.First]: 'eerste bezoek',
    [Visit.Repeated]: 'herhaald bezoek',
} as const satisfies Record<Visit, string>;

function shown(value: number): number {
    return Math.round(value * 1000) / 1000;
}

function kilobytes(bytes: number): number {
    return Math.round(bytes / 1000);
}

function showSession({ pages, takenAt }: Session): void {
    console.log(`\nHuidige winkel, gemeten op ${takenAt}`);
    console.table(
        pages.map(({ address, readings, visit }) => ({
            pagina: address,
            bezoek: VISIT_NAMES[visit],
            'eerste byte ms': shown(middleReading(readings, 'firstByteMs')),
            'LCP ms': shown(middleReading(readings, 'largestPaintMs')),
            'INP ms': shown(middleReading(readings, 'pressMs')),
            CLS: shown(middleReading(readings, 'movedLayout')),
            kB: kilobytes(middleReading(readings, 'bytes')),
        })),
    );
}

async function takeToday(): Promise<void> {
    const session = await measureShop(CURRENT_SHOP, ADDRESSES);
    writeFileSync(TODAY_FILE, `${JSON.stringify(session, null, 4)}\n`);
    showSession(session);
}

function newShop(): { readonly addresses: Addresses; readonly shop: string } {
    const { MOVED_SHOP_ADDRESS: moved, SITE_ADDRESS: own } = process.env;
    if (moved) {
        return { addresses: ADDRESSES, shop: moved };
    }
    if (!own) {
        throw new Error('SITE_ADDRESS ontbreekt. Start eerst de winkel.');
    }
    console.log(
        'Let op: deze winkel heeft verzonnen gerechten. Meet voor de lancering ook met MOVED_SHOP_ADDRESS, de winkel met de verhuisde gegevens.',
    );
    return {
        addresses: { ...ADDRESSES, [PageName.Dish]: INVENTED_DISH },
        shop: own,
    };
}

async function compareWithToday(): Promise<void> {
    if (!existsSync(TODAY_FILE)) {
        throw new Error(TAKE_AGAIN);
    }
    const today = Session.parse(JSON.parse(readFileSync(TODAY_FILE, 'utf8')));
    const { addresses, shop } = newShop();
    const measured = await measureShop(shop, addresses);
    showSession(today);
    const compared = comparePages(today, measured);
    for (const { bytes, measures, page, verdict, visit } of compared) {
        console.log(
            `\n${addresses[page]}, ${VISIT_NAMES[visit]}: ${verdict} (${kilobytes(bytes.today)} kB, nu ${kilobytes(bytes.newShop)} kB)`,
        );
        console.table(
            measures.map((one) => ({
                meting: one.measure,
                huidig: shown(one.today),
                nieuw: shown(one.newShop),
                ruis: shown(one.noise),
                uitslag: one.verdict,
            })),
        );
    }
    if (!isSameSetup(today, measured)) {
        throw new Error(
            `Deze computer of browser is een andere dan die van de huidige winkel. Deze uitslag telt niet. ${TAKE_AGAIN}`,
        );
    }
    const slower = compared.filter(({ verdict }) => verdict === Verdict.Slower);
    if (slower.length > 0) {
        throw new Error(
            `Langzamer dan de huidige winkel: ${slower.map(({ page, visit }) => `${addresses[page]} (${VISIT_NAMES[visit]})`).join(', ')}`,
        );
    }
}

try {
    const measure =
        process.argv[2] === TODAY ? takeToday : compareWithToday;
    await measure();
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
}
