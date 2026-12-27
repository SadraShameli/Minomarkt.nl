import { ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    DISH_COLUMNS,
    type DishSheet,
    ImportFault,
    makeNameBook,
    type NameBooks,
    NameKind,
    titleOfField,
} from '~/workflows/catalogue/dish-columns';
import {
    findDoubles,
    matchRows,
    readRow,
    readRows,
} from '~/workflows/catalogue/look-at-import';
import { toTable } from '~/workflows/reports/table-file';

import { dish } from './examples.ts';

const EMPTY = makeNameBook([]);

const BOOKS: NameBooks = {
    [NameKind.Allergen]: makeNameBook([{ id: 'melk', name: 'Melk' }]),
    [NameKind.Category]: makeNameBook([
        { id: 'pcat_invented', name: 'Soep' },
        { id: 'pcat_other', name: 'Vis | schelpdieren' },
        { id: 'pcat_one', name: 'Salade' },
        { id: 'pcat_two', name: 'Salade' },
    ]),
    [NameKind.ChoiceGroup]: EMPTY,
    [NameKind.Diet]: EMPTY,
    [NameKind.Dish]: EMPTY,
    [NameKind.Ingredient]: EMPTY,
    [NameKind.Tag]: EMPTY,
};

const DETAILS = dish.details;

if (DETAILS === null) {
    throw new Error('The invented dish has no details.');
}

const SHEET: DishSheet = {
    dish: {
        ...dish,
        category_ids: ['pcat_invented', 'pcat_other', 'pcat_one'],
        description: 'Eerste regel\r\nmet ; en "aanhaling"',
        details: {
            ...DETAILS,
            deposit_cents: 15,
            order_until: '2027-01-08T16:30:12.345Z',
            preorder_day: '2027-01-09',
        },
        product_number: '0012',
        title: '=Soep',
    },
    id: 'prod_invented',
    stock: 12,
};

const HEADER = ['Id', ...DISH_COLUMNS.map(({ title }) => title)];

function cellsOf(
    sheet: DishSheet,
    changed: Readonly<Record<string, string>> = {},
): string[] {
    return [
        sheet.id,
        ...DISH_COLUMNS.map(
            ({ cellOf, title }) => changed[title] ?? cellOf(sheet, BOOKS),
        ),
    ];
}

function read(file: string, sheets: readonly DishSheet[] = [SHEET]) {
    return matchRows(readRows(file), sheets).map((row) => readRow(row, BOOKS));
}

function problemOf(work: () => unknown) {
    try {
        work();
        return null;
    } catch (error) {
        return readProblem(error);
    }
}

describe('an exported file', () => {
    it('changes nothing when it comes back', () => {
        const [row] = read(toTable([HEADER, cellsOf(SHEET)]));
        expect(row?.changes).toEqual([]);
        expect(row?.faults).toEqual([]);
    });

    it('makes a name that looks like a formula harmless', () => {
        expect(toTable([HEADER, cellsOf(SHEET)])).toContain("'=Soep");
    });

    it('still changes nothing after a spreadsheet rewrote it', () => {
        const [row] = read(
            toTable([
                HEADER,
                cellsOf(SHEET, {
                    'Afhaaldatum voorbestelling': '9-1-2027',
                    'Bestellen kan tot': '8-1-2027 17:30',
                    Categorieën: '[pcat_one] | [pcat_other] | Soep',
                    Prijs: '€ 9,5',
                    Status: 'concept',
                }),
            ]).replaceAll('\n', '\r\n'),
        );
        expect(row).toMatchObject({ changes: [], faults: [] });
    });
});

describe('a changed file', () => {
    it('shows field by field what changes', () => {
        const [row] = read(
            toTable([
                HEADER,
                cellsOf(SHEET, {
                    Allergenen: 'Melk',
                    Naam: "'=Bouillon",
                    Prijs: '10',
                    Voorraad: '',
                }),
            ]),
        );
        expect(row?.changes).toEqual([
            { column: 'Naam', from: "'=Soep", to: "'=Bouillon" },
            { column: 'Prijs', from: '9,50', to: '10,00' },
            { column: 'Voorraad', from: '12', to: '' },
            { column: 'Allergenen', from: '', to: 'Melk' },
        ]);
        expect(Object.fromEntries(row?.values ?? [])).toEqual({
            price_cents: 1000,
            stock: null,
            'terms.allergen': ['melk'],
            title: '=Bouillon',
        });
    });

    it.each([
        ['Prijs', 'gratis', ImportFault.Invalid],
        ['Prijs', '1,234', ImportFault.Invalid],
        ['Voorraad', '-1', ImportFault.Invalid],
        ['Afhaaldatum voorbestelling', '31-2-2027', ImportFault.Invalid],
        ['Status', 'Weg', ImportFault.Invalid],
        ['Categorieën', 'Onbekend', ImportFault.UnknownName],
        ['Categorieën', 'Salade', ImportFault.UnknownName],
    ])('names a wrong cell: %s "%s"', (column, value, fault) => {
        const [row] = read(
            toTable([HEADER, cellsOf(SHEET, { [column]: value })]),
        );
        expect(row?.faults).toEqual([{ column, fault, value }]);
    });

    it('touches no field whose column is missing', () => {
        const [row] = read('Id,Prijs\nprod_invented,"9,75"\n');
        expect(row?.changes).toEqual([
            { column: 'Prijs', from: '9,50', to: '9,75' },
        ]);
    });

    it('never empties a field when a row is cut short', () => {
        const [row] = read('Id;Naam;Prijs\nprod_invented;Soep\n');
        expect(row?.faults).toEqual([
            {
                column: 'Prijs',
                fault: ImportFault.MissingCells,
                value: null,
            },
        ]);
    });
});

describe('the cells of a file', () => {
    it.each([
        ['with a sign at the start', '\uFEFFId;Naam\n1;Soep\n'],
        ['with commas', 'Id,Naam\n1,Soep\n'],
        ['of a spreadsheet', 'Id;Naam\r\n1;Soep\r\n'],
        ['with spaces around a title', ' Id ; Naam \n1;Soep'],
        ['with quotes everywhere', '"Id";"Naam"\n"1";"Soep"'],
        ['with an empty column at the end', 'Id;Naam;\n1;Soep;\n'],
    ])('are the same %s', (_, file) => {
        expect(readRows(file)).toEqual([
            { cells: { Id: '1', Naam: 'Soep' }, number: 2 },
        ]);
    });

    it('keep their separators, quotes and lines', () => {
        const [row] = readRows('Id;Naam\n1;"Soep; ""vers""\nvan de dag"\n');
        expect(row?.cells.Naam).toBe('Soep; "vers"\nvan de dag');
    });

    it('that are missing are told apart from empty ones', () => {
        const [row] = readRows('Id;Naam;Prijs\n1;\n');
        expect(row?.cells).toStrictEqual({
            Id: '1',
            Naam: '',
            Prijs: undefined,
        });
    });
});

describe('a row without its last empty cells', () => {
    it.each([
        ['a known dish', "prod_invented;'=Soep", []],
        ['a new dish', ';Bouillon', ['Naam']],
    ])('is read as it is meant: %s', (_, cells, changed) => {
        const [row] = read(
            `Id;Naam;Titel in Google;Tekst in Google\n${cells}\n`,
        );
        expect(row?.faults).toEqual([]);
        expect(row?.changes.map(({ column }) => column)).toEqual(changed);
    });
});

describe('matching a row', () => {
    const other: DishSheet = {
        ...SHEET,
        dish: { ...SHEET.dish, handle: 'ander', product_number: '7' },
        id: 'prod_other',
    };

    it.each([
        ['prod_other;0012;verzonnen-gerecht', 'prod_other'],
        ['prod_gone;0012;ander', 'prod_invented'],
        [';;ander', 'prod_other'],
        [';99;nieuw', undefined],
    ])('takes id, then number, then address: %s', (cells, id) => {
        const [row] = matchRows(
            readRows(`Id;Productnummer;Webadres\n${cells}\n`),
            [SHEET, other],
        );
        expect(row?.sheet?.id).toBe(id);
    });

    it('names both rows of one dish', () => {
        const rows = matchRows(
            readRows('Id;Webadres\nprod_other;\n;ander\n;los\n'),
            [other],
        );
        expect([...findDoubles(rows).keys()].toSorted()).toEqual([2, 3]);
    });
});

describe('a file that is refused', () => {
    it.each([
        ['above 2 MB', `Naam\n${'a'.repeat(2 * 1024 * 1024)}`, 'file'],
        ['above 1,000 rows', `Naam\n${'Soep\n'.repeat(1001)}`, 'rows'],
        ['without rows', 'Naam\n', 'file'],
        ['with a quote that never ends', 'Naam\n"Soep\nSalade\n', 'file'],
        ['with an unknown column', 'Naam;Kleur\nSoep;Groen\n', 'Kleur'],
    ])('%s', (_, file, field) => {
        expect(problemOf(() => readRows(file))).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field }] },
        });
    });

    it('takes exactly 1,000 rows and counts from the header', () => {
        const rows = readRows(`Naam\n\n${'Soep\n'.repeat(1000)}`);
        expect(rows).toHaveLength(1000);
        expect(rows[0]?.number).toBe(3);
    });
});

describe('the columns', () => {
    it('have a title and a field of their own', () => {
        expect(new Set(HEADER).size).toBe(HEADER.length);
        expect(new Set(DISH_COLUMNS.map(({ field }) => field)).size).toBe(
            DISH_COLUMNS.length,
        );
    });

    it('are found by the field of a refusal', () => {
        expect(titleOfField('details.order_until')).toBe('Bestellen kan tot');
        expect(titleOfField('photos.0.address')).toBe("Foto's");
        expect(titleOfField('unknown')).toBeNull();
    });

    it('call a proposed dish a draft', () => {
        const status = DISH_COLUMNS.find(({ field }) => field === 'status');
        const proposed = {
            ...SHEET,
            dish: { ...SHEET.dish, status: ProductStatus.PROPOSED },
        };
        expect(status?.cellOf(proposed, BOOKS)).toBe('Concept');
    });
});
