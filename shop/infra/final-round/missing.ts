import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type Flow, type FlowHome, FLOWS, FlowTag } from '@minomarkt/tests/flows';

export const SHOP_FOLDER = resolve(import.meta.dirname, '../..');
export const BROWSER_TESTS = 'tests/e2e';

const PRIVACY_TEXT = 'infra/legal/privacybeleid.html';
const OPEN_VALUE = '[nog invullen]';
const BROWSER_TEST = '.spec.ts';
const TEST = '.test.ts';

const HOMES_WITHOUT_A_FLOW: readonly FlowHome[] = [
    { folder: 'tests/infra', part: 'P01' },
    { folder: 'tests/money', part: 'P02' },
    { folder: 'tests/e2e/access', part: 'P03' },
    { folder: 'tests/e2e/messages-base', part: 'P04' },
    { folder: 'tests/e2e/design-base', part: 'P05' },
    { folder: 'tests/e2e/content', part: 'P06' },
    { folder: 'tests/e2e/search', part: 'P15' },
    { folder: 'tests/e2e/reports', part: 'P19' },
    { folder: 'tests/e2e/customers', part: 'P21' },
    { folder: 'tests/e2e/pages-of-the-site', part: 'P23' },
    { folder: 'tests/e2e/findability', part: 'P25' },
    { folder: 'tests/e2e/google', part: 'P27' },
    { folder: 'tests/e2e/running', part: 'P29' },
];

export function findTests(folder: string, shop = SHOP_FOLDER): string[] {
    const ending = folder.startsWith(BROWSER_TESTS) ? BROWSER_TEST : TEST;
    const path = join(shop, folder);
    return existsSync(path)
        ? readdirSync(path, { encoding: 'utf8', recursive: true })
              .filter((file) => file.endsWith(ending))
              .map((file) => join(folder, file))
              .toSorted()
        : [];
}

export function homesOfParts(): readonly FlowHome[] {
    const homes = [
        ...HOMES_WITHOUT_A_FLOW,
        ...FLOWS.flatMap(({ writtenIn }) => writtenIn),
    ];
    return [
        ...new Map(homes.map((home) => [home.folder, home])).values(),
    ].toSorted((one, other) => one.part.localeCompare(other.part));
}

function hasFlow({ tag }: Flow, { folder }: FlowHome, shop: string): boolean {
    const name = Object.entries(FlowTag).find(([, value]) => value === tag);
    const used = new RegExp(`\\bFlowTag\\.${name?.[0]}\\b`);
    return findTests(folder, shop).some((file) =>
        used.test(readFileSync(join(shop, file), 'utf8')),
    );
}

export function findMissing(shop = SHOP_FOLDER): readonly string[] {
    const parts = homesOfParts()
        .filter(({ folder }) => findTests(folder, shop).length === 0)
        .map(({ folder, part }) => `Bouwdeel ${part}: geen test in ${folder}`);
    const flows = FLOWS.flatMap((flow) =>
        flow.writtenIn
            .filter((home) => !hasFlow(flow, home, shop))
            .map(
                ({ folder, part }) =>
                    `Verhaal ${flow.number} (${flow.tag}), bouwdeel ${part}: geen test in ${folder}`,
            ),
    );
    const texts = readFileSync(join(shop, PRIVACY_TEXT), 'utf8').includes(
        OPEN_VALUE,
    )
        ? [`Privacytekst: vul in ${PRIVACY_TEXT} in wat er bij ${OPEN_VALUE} hoort`]
        : [];
    return [...parts, ...flows, ...texts];
}
