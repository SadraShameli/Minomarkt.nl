import { ProductStatus } from '@medusajs/framework/utils';
import { toCents, toEuros } from '@minomarkt/money';
import { dayOf, momentOf, timeOf } from '@minomarkt/shared/dates';
import { DetailFault } from '@minomarkt/shared/problems';
import { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import { DishUnit, TermKind } from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';

import { safeText } from '~/workflows/reports/table-file';

import type { DishVersion } from './write-version';

export const ImportFault = {
    ...DetailFault,
    MissingCells: 'missing_cells',
    TwiceInFile: 'twice_in_file',
    UnknownName: 'unknown_name',
} as const;

export type ImportFault = (typeof ImportFault)[keyof typeof ImportFault];

export const NameKind = {
    ...TermKind,
    Category: 'category',
    ChoiceGroup: 'choice_group',
    Dish: 'dish',
    Tag: 'tag',
} as const;

export type NameKind = (typeof NameKind)[keyof typeof NameKind];

export interface NameBook {
    readonly idOf: (name: string) => string | null;
    readonly ids: ReadonlySet<string>;
    readonly nameOf: (id: string) => string;
}

export type NameBooks = Readonly<Record<NameKind, NameBook>>;

export interface DishSheet {
    readonly dish: DishVersion;
    readonly id: string;
    readonly stock: number | null;
}

interface Unread {
    readonly fault: ImportFault;
    readonly value: string | null;
}

type Parsed<Value> = Unread | { readonly found: Value };

export type ReadCell =
    | Unread
    | {
          readonly cell: string;
          readonly found: unknown;
      };

export interface DishColumn {
    readonly cellOf: (sheet: DishSheet, books: NameBooks) => string;
    readonly field: string;
    readonly read: (cell: string, books: NameBooks) => ReadCell;
    readonly title: string;
}

interface ColumnParts<Value> {
    readonly field: string;
    readonly get: (sheet: DishSheet, books: NameBooks) => Value;
    readonly parse: (text: string, books: NameBooks) => Parsed<Value>;
    readonly show: (value: Value, books: NameBooks) => string;
    readonly title: string;
}

type Details = NonNullable<DishVersion['details']>;

export const ID_TITLE = 'Id';
export const SEEN_STOCK_TITLE = 'Voorraad in dit bestand bij het maken';
export const STOCK_FIELD = 'stock';
export const PHOTOS_FIELD = 'photos';
export const TERMS_FIELD = 'terms.';

const BETWEEN_NAMES = '|';
const WITHOUT_NUMBER = '?';
const WHOLE_NUMBER = /^\d+$/;
const EUROS = /^\d+(?:[.,]\d{1,2})?$/;
const DUTCH_DAY = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;
const DAY_AND_TIME = /^(\S+)\s+(\d{1,2}:\d{2})(?::00)?$/;

const YES = 'Ja';
const NO = 'Nee';

const STATUS_NAMES = {
    [ProductStatus.DRAFT]: 'Concept',
    [ProductStatus.PUBLISHED]: 'Online',
} as const;

const VAT_NAMES = {
    [VatClass.Low]: 'Laag',
    [VatClass.High]: 'Hoog',
} as const satisfies Record<VatClass, string>;

const UNIT_NAMES = {
    [DishUnit.Piece]: 'Per stuk',
    [DishUnit.Kilo]: 'Per kilo',
} as const satisfies Record<DishUnit, string>;

export function makeNameBook(
    items: readonly { readonly id: string; readonly name: string }[],
): NameBook {
    const times = new Map<string, number>();
    for (const { name } of items) {
        times.set(name.trim(), (times.get(name.trim()) ?? 0) + 1);
    }
    const names = new Map(
        items.map(({ id, name }) => {
            const own = name.trim();
            const isClear =
                own !== '' &&
                times.get(own) === 1 &&
                !own.includes(BETWEEN_NAMES) &&
                !own.startsWith('[');
            return [id, isClear ? own : `[${id}]`];
        }),
    );
    const known = new Map(
        [...names].flatMap(([id, name]) => [
            [name, id] as const,
            [`[${id}]`, id] as const,
        ]),
    );
    return {
        idOf: (name) => known.get(name) ?? null,
        ids: new Set(names.keys()),
        nameOf: (id) => names.get(id) ?? `[${id}]`,
    };
}

export function cleanCell(cell: string): string {
    return cell.replaceAll(/\r\n?/g, '\n').trim();
}

function withoutGuard(cell: string): string {
    const text = cell.slice(1);
    return cell.startsWith("'") && safeText(text) !== text ? text : cell;
}

function unreadable(value: string): Unread {
    return { fault: ImportFault.Invalid, value };
}

function column<Value>({
    field,
    get,
    parse,
    show,
    title,
}: ColumnParts<Value>): DishColumn {
    const toCell = (value: Value, books: NameBooks): string =>
        cleanCell(safeText(show(value, books)));
    return {
        cellOf: (sheet, books) => toCell(get(sheet, books), books),
        field,
        read: (cell, books) => {
            const parsed = parse(withoutGuard(cleanCell(cell)), books);
            return 'fault' in parsed
                ? parsed
                : { cell: toCell(parsed.found, books), found: parsed.found };
        },
        title,
    };
}

function detail<Field extends keyof Details>(field: Field) {
    return {
        field: `details.${field}`,
        get: ({ dish }: DishSheet): Details[Field] | null =>
            dish.details?.[field] ?? null,
    };
}

const text = {
    parse: (words: string): Parsed<string | null> => ({ found: words }),
    show: (words: string | null): string => words ?? '',
};

const whole = {
    parse: (words: string): Parsed<number | null> => {
        if (words === '') {
            return { found: null };
        }
        return WHOLE_NUMBER.test(words)
            ? { found: Number(words) }
            : unreadable(words);
    },
    show: (value: number | null): string => String(value ?? ''),
};

const euros = {
    parse: (words: string): Parsed<number | null> => {
        const amount = words.replace('€', '').trim();
        if (amount === '') {
            return { found: null };
        }
        return EUROS.test(amount)
            ? { found: toCents(amount.replace(',', '.')) }
            : unreadable(words);
    },
    show: (cents: number | null): string =>
        cents === null ? '' : toEuros(cents).replace('.', ','),
};

const yesOrNo = {
    parse: (words: string): Parsed<boolean | null> => {
        switch (words.toLowerCase()) {
            case '': {
                return { found: null };
            }
            case YES.toLowerCase(): {
                return { found: true };
            }
            case NO.toLowerCase(): {
                return { found: false };
            }
            default: {
                return unreadable(words);
            }
        }
    },
    show: (value: boolean | null): string => {
        if (value === null) {
            return '';
        }
        return value ? YES : NO;
    },
};

function readDay(words: string): Day | null {
    const [, day = '', month = '', year = ''] = DUTCH_DAY.exec(words) ?? [];
    const read = Day.safeParse(
        year === ''
            ? words
            : `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`,
    );
    return read.success ? read.data : null;
}

const dayOnly = {
    parse: (words: string): Parsed<string | null> => {
        if (words === '') {
            return { found: null };
        }
        const day = readDay(words);
        return day === null ? unreadable(words) : { found: day };
    },
    show: (day: string | null): string => day ?? '',
};

const dayAndTime = {
    parse: (words: string): Parsed<string | null> => {
        if (words === '') {
            return { found: null };
        }
        const [, date = '', clock = ''] = DAY_AND_TIME.exec(words) ?? [];
        const day = readDay(date);
        const time = ClockTime.safeParse(clock.padStart(5, '0'));
        return day === null || !time.success
            ? unreadable(words)
            : { found: momentOf(day, time.data).toISOString() };
    },
    show: (moment: string | null): string => {
        if (moment === null) {
            return '';
        }
        const at = new Date(moment);
        return `${dayOf(at)} ${timeOf(at)}`;
    },
};

function oneOf<Value extends string>(names: Readonly<Record<Value, string>>) {
    const entries = Object.entries<string>(names);
    return {
        parse: (words: string): Parsed<string | null> => {
            if (words === '') {
                return { found: null };
            }
            const [value] =
                entries.find(
                    ([, name]) => name.toLowerCase() === words.toLowerCase(),
                ) ?? [];
            return value === undefined ? unreadable(words) : { found: value };
        },
        show: (value: string | null): string =>
            entries.find(([known]) => known === value)?.[1] ?? '',
    };
}

function partsOf(words: string): string[] {
    const parts = words
        .split(BETWEEN_NAMES)
        .map((part) => part.trim())
        .filter((part) => part !== '');
    return [...new Set(parts)];
}

function join(parts: readonly string[]): string {
    return parts.join(` ${BETWEEN_NAMES} `);
}

function namesOf(kind: NameKind, { keepsOrder }: { keepsOrder: boolean }) {
    return {
        parse: (words: string, books: NameBooks): Parsed<readonly string[]> => {
            const ids: string[] = [];
            for (const name of partsOf(words)) {
                const id = books[kind].idOf(name);
                if (id === null) {
                    return { fault: ImportFault.UnknownName, value: name };
                }
                ids.push(id);
            }
            return { found: ids };
        },
        show: (ids: readonly string[], books: NameBooks): string => {
            const names = ids.map((id) => books[kind].nameOf(id));
            return join(
                keepsOrder
                    ? names
                    : names.toSorted((one, other) =>
                          one.localeCompare(other, 'nl'),
                      ),
            );
        },
    };
}

const photoNumbers = {
    parse: (words: string): Parsed<readonly string[]> => {
        const numbers = partsOf(words);
        const wrong = numbers.find((number) => !WHOLE_NUMBER.test(number));
        return wrong === undefined ? { found: numbers } : unreadable(wrong);
    },
    show: (numbers: readonly string[]): string => join(numbers),
};

function termsColumn(kind: TermKind, title: string): DishColumn {
    return column({
        ...namesOf(kind, { keepsOrder: false }),
        field: `${TERMS_FIELD}${kind}`,
        get: ({ dish }, books) =>
            dish.term_ids.filter((id) => books[kind].ids.has(id)),
        title,
    });
}

export const DISH_COLUMNS: readonly DishColumn[] = [
    column({
        ...text,
        field: 'product_number',
        get: ({ dish }) => dish.product_number,
        title: 'Productnummer',
    }),
    column({
        ...text,
        field: 'handle',
        get: ({ dish }) => dish.handle,
        title: 'Webadres',
    }),
    column({
        ...text,
        field: 'title',
        get: ({ dish }) => dish.title,
        title: 'Naam',
    }),
    column({
        ...oneOf(STATUS_NAMES),
        field: 'status',
        get: ({ dish }) =>
            dish.status === ProductStatus.PUBLISHED
                ? ProductStatus.PUBLISHED
                : ProductStatus.DRAFT,
        title: 'Status',
    }),
    column({
        ...dayAndTime,
        ...detail('publish_at'),
        title: 'Online zetten op',
    }),
    column({
        ...euros,
        field: 'price_cents',
        get: ({ dish }) => dish.price_cents,
        title: 'Prijs',
    }),
    column({
        ...oneOf(UNIT_NAMES),
        ...detail('unit'),
        title: 'Prijs per',
    }),
    column({
        ...oneOf(VAT_NAMES),
        field: 'vat_class',
        get: ({ dish }) => dish.vat_class,
        title: 'Btw-tarief',
    }),
    column({
        ...euros,
        ...detail('deposit_cents'),
        title: 'Statiegeld',
    }),
    column({
        ...whole,
        field: STOCK_FIELD,
        get: ({ stock }) => stock,
        title: 'Voorraad',
    }),
    column({
        ...whole,
        ...detail('low_stock_at'),
        title: 'Melding bij',
    }),
    column({
        ...yesOrNo,
        field: 'allow_backorder',
        get: ({ dish }) => dish.allow_backorder,
        title: 'Doorverkopen zonder voorraad',
    }),
    column({
        ...yesOrNo,
        ...detail('one_per_order'),
        title: 'Hoogstens één per bestelling',
    }),
    column({
        ...namesOf(NameKind.Category, { keepsOrder: false }),
        field: 'category_ids',
        get: ({ dish }) => dish.category_ids,
        title: 'Categorieën',
    }),
    column({
        ...namesOf(NameKind.Tag, { keepsOrder: false }),
        field: 'tag_ids',
        get: ({ dish }) => dish.tag_ids,
        title: 'Labels',
    }),
    termsColumn(TermKind.Allergen, 'Allergenen'),
    column({
        ...yesOrNo,
        field: 'allergens_checked',
        get: ({ dish }) =>
            (dish.details?.allergens_checked_at ?? null) !== null,
        title: 'Allergenen gecontroleerd',
    }),
    termsColumn(TermKind.Ingredient, 'Ingrediënten'),
    termsColumn(TermKind.Diet, 'Diëten'),
    column({
        ...namesOf(NameKind.ChoiceGroup, { keepsOrder: true }),
        field: 'choice_groups',
        get: ({ dish }) =>
            dish.choice_groups
                .toSorted((one, other) => one.position - other.position)
                .map(({ group_id }) => group_id),
        title: 'Keuzegroepen',
    }),
    column({
        ...text,
        field: 'subtitle',
        get: ({ dish }) => dish.subtitle,
        title: 'Korte tekst',
    }),
    column({
        ...text,
        field: 'description',
        get: ({ dish }) => dish.description,
        title: 'Lange tekst',
    }),
    column({
        ...text,
        ...detail('usage_text'),
        title: 'Gebruiksaanwijzing',
    }),
    column({
        ...text,
        ...detail('mail_note'),
        title: 'Tekst in de bevestiging',
    }),
    column({
        ...photoNumbers,
        field: PHOTOS_FIELD,
        get: ({ dish }) =>
            dish.photos.map(({ photo_id }) => photo_id ?? WITHOUT_NUMBER),
        title: "Foto's",
    }),
    column({
        ...namesOf(NameKind.Dish, { keepsOrder: true }),
        field: 'details.extras',
        get: ({ dish }) => dish.details?.extras ?? [],
        title: "Extra's",
    }),
    column({
        ...text,
        ...detail('related_title'),
        title: 'Titel bij verwante gerechten',
    }),
    column({
        ...text,
        ...detail('related_text'),
        title: 'Tekst bij verwante gerechten',
    }),
    column({
        ...text,
        ...detail('related_button'),
        title: 'Knop bij verwante gerechten',
    }),
    column({
        ...dayOnly,
        ...detail('preorder_day'),
        title: 'Afhaaldatum voorbestelling',
    }),
    column({
        ...dayAndTime,
        ...detail('order_until'),
        title: 'Bestellen kan tot',
    }),
    column({
        ...yesOrNo,
        ...detail('packaged'),
        title: 'Verpakt',
    }),
    column({
        ...whole,
        field: 'weight',
        get: ({ dish }) => dish.weight,
        title: 'Gewicht in gram',
    }),
    column({
        ...yesOrNo,
        ...detail('hidden'),
        title: 'Verborgen in de lijst',
    }),
    column({
        ...whole,
        ...detail('position'),
        title: 'Plek in de lijst',
    }),
    column({
        ...text,
        ...detail('search_title'),
        title: 'Titel in Google',
    }),
    column({
        ...text,
        ...detail('search_description'),
        title: 'Tekst in Google',
    }),
];

export function titleOfField(field: string): string | null {
    return (
        DISH_COLUMNS.find(
            (known) =>
                known.field === field || field.startsWith(`${known.field}.`),
        )?.title ?? null
    );
}
