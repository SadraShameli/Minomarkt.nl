import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';

import type { Period } from '../period.ts';
import { cents, count, tableBlock, text } from '../view.ts';
import {
    comparisonBlocks,
    courseBlock,
    readWithCompared,
    sortRows,
    type StandardQuestion,
} from './question.ts';
import {
    netSalesOf,
    NO_CATEGORY,
    ordersOf,
    piecesOf,
    readSoldLines,
    type SoldLine,
} from './sold-lines.ts';

const COLUMNS = [
    'Gerecht',
    'Productnummer',
    'Stuks',
    'Netto omzet',
    'Bestellingen',
    'Categorie',
    'Prijs van keuzes',
];

type Cell = ReportValue | null;

interface DishRow {
    readonly cells: readonly Cell[];
    readonly choices: readonly (readonly Cell[])[];
}

function choiceRows(lines: readonly SoldLine[]): Cell[][] {
    const chosen = lines.flatMap(({ choices, orderId, pieces }) =>
        choices.map((choice) => ({ ...choice, orderId, pieces })),
    );
    return [...Map.groupBy(chosen, ({ name }) => name)]
        .map(([name, own]) => ({
            name,
            orders: new Set(own.map(({ orderId }) => orderId)).size,
            pieces: own.reduce((total, { pieces }) => total + pieces, 0),
            valueCents: own.reduce(
                (total, { valueCents }) => total + valueCents,
                0,
            ),
        }))
        .toSorted(
            (one, other) =>
                other.pieces - one.pieces ||
                one.name.localeCompare(other.name, 'nl'),
        )
        .map(({ name, orders, pieces, valueCents }) => [
            text(`–\u00A0${name}`),
            null,
            count(pieces),
            null,
            count(orders),
            null,
            cents(valueCents),
        ]);
}

function dishRow(lines: readonly SoldLine[]): DishRow {
    const newest = lines.toSorted(
        (one, other) => other.at.getTime() - one.at.getTime(),
    )[0];
    const categories = newest?.categories.map(({ name }) => name) ?? [];
    return {
        cells: [
            text(newest?.name ?? ''),
            newest?.productNumber ? text(newest.productNumber) : null,
            count(piecesOf(lines)),
            cents(netSalesOf(lines)),
            count(ordersOf(lines)),
            text(categories.join(', ') || NO_CATEGORY),
            null,
        ],
        choices: choiceRows(lines),
    };
}

function totalsOf(lines: readonly SoldLine[]): ReportValue[] {
    return [
        count(piecesOf(lines)),
        cents(netSalesOf(lines)),
        count(ordersOf(lines)),
    ];
}

export async function dishesReport(
    scope: MedusaContainer,
    question: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const [lines, earlier] = await readWithCompared(
        question.compare,
        period,
        (asked) => readSoldLines(scope, question, asked),
    );
    const rows = [...Map.groupBy(lines, ({ dishKey }) => dishKey).values()].map(
        dishRow,
    );
    const totals = totalsOf(lines);
    const byPieces = { column: 2, descending: true };
    return [
        tableBlock('Gerechten', COLUMNS, [
            ...sortRows(rows, question.sort ?? byPieces).flatMap(
                ({ cells, choices }) => [cells, ...choices],
            ),
            [text('Totaal'), null, ...totals, null, null],
        ]),
        ...comparisonBlocks(
            question.compare,
            ['Stuks', 'Netto omzet', 'Bestellingen'],
            totals,
            earlier && totalsOf(earlier),
        ),
        courseBlock(
            period,
            lines.map(({ at, day, pieces }) => ({ at, day, value: pieces })),
            count,
        ),
    ];
}
