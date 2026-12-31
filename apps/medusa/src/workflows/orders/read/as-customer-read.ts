import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { OrderLine, RemovedDish } from '@minomarkt/shared/shapes/order';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { LineWords } from '~/workflows/cart/read-cart';
import { inLanguage } from '~/workflows/menu/in-language';
import { readOwnAddresses } from '~/workflows/menu/local-addresses';
import {
    choicesWithWords,
    linesInLanguage,
    withWords,
} from '~/workflows/menu/names-in-language';
import { termsInLanguage } from '~/workflows/menu/terms-in-language';
import { languageOfOrder } from '~/workflows/messages/language-of';

import { readCustomerOrder } from './customer-order';

const OrderWithWords = z.object({
    items: z
        .array(
            z.object({
                id: z.string(),
                product_id: z.string().nullish(),
                metadata: z.object({ words: LineWords.nullish() }).nullish(),
            }),
        )
        .nullish(),
});

type ReceiptLine = Receipt['lines'][number];

interface OrderedDishes {
    readonly lines: readonly OrderLine[];
    readonly removedDishes: readonly RemovedDish[];
}

async function readItems(scope: MedusaContainer, orderId: string) {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: ['items.id', 'items.metadata', 'items.product_id'],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    return OrderWithWords.parse(data[0]).items ?? [];
}

async function readWords(
    scope: MedusaContainer,
    orderId: string,
    language: Locale,
    { lines, removedDishes }: OrderedDishes,
    historical: readonly ReceiptLine[] = [],
): Promise<ReadonlyMap<string, LineWords>> {
    const [orderLanguage, items] = await Promise.all([
        languageOfOrder(scope, orderId),
        readItems(scope, orderId),
    ]);
    const kept = new Map(
        items.flatMap(({ id, metadata }) =>
            metadata?.words && language === orderLanguage
                ? [[id, metadata.words] as const]
                : [],
        ),
    );
    const removed = removedDishes.map(({ id, name }) => {
        const exact = historical.find((line) => line.lineId === id);
        const older = historical.filter(
            (line) => line.lineId === null && line.name === name,
        );
        const source = exact ?? (older.length === 1 ? older[0] : undefined);
        return {
            choices: source?.choices ?? [],
            dishId: items.find((item) => item.id === id)?.product_id ?? null,
            id,
            name,
            package: null,
        };
    });
    const added = [...lines, ...removed].filter(({ id }) => !kept.has(id));
    const words = await linesInLanguage(scope, language, added);
    return new Map([
        ...kept,
        ...added.flatMap(({ id }, place) => {
            const own = words[place];
            return own === undefined ? [] : [[id, own] as const];
        }),
    ]);
}

async function readMailNotes(
    scope: MedusaContainer,
    language: Locale,
    lines: readonly OrderLine[],
): Promise<ReadonlyMap<string, string>> {
    const dishIds = lines.flatMap(({ dishId, mailNote }) =>
        dishId === null || mailNote === '' ? [] : [dishId],
    );
    if (dishIds.length === 0) {
        return new Map();
    }
    const details = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishDetails({ product_id: [...new Set(dishIds)] });
    const notes = details.map(({ id, mail_note, product_id }) => ({
        id,
        mail_note,
        product_id,
    }));
    return new Map(
        (await inLanguage(scope, language, notes)).map(
            ({ mail_note, product_id }) => [product_id, mail_note ?? ''],
        ),
    );
}

export async function asCustomerRead<Order extends OrderedDishes>(
    scope: MedusaContainer,
    orderId: string,
    order: Order,
    language: Locale,
): Promise<Order> {
    if (language === DEFAULT_LOCALE) {
        return order;
    }
    const { lines, removedDishes }: OrderedDishes = order;
    const [addresses, words, notes, allergens] = await Promise.all([
        readOwnAddresses(scope, language),
        readWords(scope, orderId, language, order),
        readMailNotes(scope, language, lines),
        termsInLanguage(
            scope,
            language,
            lines.flatMap((line) => line.allergens),
        ),
    ]);
    const terms = new Map(allergens.map((term) => [term.id, term]));
    return {
        ...order,
        lines: lines.map((line) => {
            const own = words.get(line.id);
            return {
                ...(own === undefined ? line : withWords(line, own)),
                allergens: line.allergens.map(
                    (term) => terms.get(term.id) ?? term,
                ),
                localAddress: addresses.get(line.dishId ?? ''),
                mailNote: notes.get(line.dishId ?? '') ?? line.mailNote,
            };
        }),
        removedDishes: removedDishes.map((dish) => ({
            ...dish,
            name: words.get(dish.id)?.name ?? dish.name,
        })),
    };
}

function legacyLineId(
    line: ReceiptLine,
    order: OrderedDishes,
): string | undefined {
    const matching = order.lines.filter(
        (dish) =>
            dish.name === line.name &&
            (dish.package?.name ?? null) === line.packageName &&
            dish.choices.length === line.choices.length &&
            line.choices.every(({ choiceId, label, groupTitle }, index) => {
                const choice = dish.choices[index];
                return (
                    choice?.choiceId === choiceId &&
                    choice.label === label &&
                    choice.groupTitle === groupTitle
                );
            }),
    );
    const candidates = [
        ...matching,
        ...order.removedDishes.filter((dish) => dish.name === line.name),
    ];
    return candidates.length === 1 ? candidates[0]?.id : undefined;
}

function uniqueNames(
    entries: readonly (readonly [string, string | undefined])[],
): ReadonlyMap<string, string | undefined> {
    const names = new Map<string, string | undefined>();
    for (const [original, translated] of entries) {
        const conflict =
            names.has(original) && names.get(original) !== translated;
        names.set(original, conflict ? undefined : translated);
    }
    return names;
}

function translatedAmounts(
    {
        name,
        sources,
    }: Pick<Receipt['removedDishes'][number], 'name' | 'sources'>,
    total: number,
    fallback: ReadonlyMap<string, string | undefined>,
    translate: (id: string) => string | null | undefined,
) {
    const sum = sources.reduce((n, row) => n + row.cents, 0);
    if (sources.length === 0 || sum !== total) {
        return [{ name: fallback.get(name) ?? name, cents: total }];
    }
    const amounts = new Map<string, number>();
    for (const { lineId, cents } of sources) {
        const label = translate(lineId) ?? name;
        amounts.set(label, (amounts.get(label) ?? 0) + cents);
    }
    return [...amounts].flatMap(([label, cents]) =>
        cents === 0 ? [] : [{ name: label, cents }],
    );
}

function receiptLineAsRead(
    line: ReceiptLine,
    order: OrderedDishes,
    words: ReadonlyMap<string, LineWords>,
    packages: ReadonlyMap<string, string | undefined>,
): ReceiptLine {
    const id = line.lineId ?? legacyLineId(line, order);
    const shown = id === undefined ? undefined : words.get(id);
    const { packageName } = line;
    return {
        ...line,
        name: shown?.name ?? line.name,
        packageName:
            packageName === null
                ? null
                : (shown?.packageName ??
                  packages.get(packageName) ??
                  packageName),
        choices: shown ? choicesWithWords(line.choices, shown) : line.choices,
    };
}

export async function receiptAsCustomerRead(
    scope: MedusaContainer,
    orderId: string,
    receipt: Receipt,
    language: Locale,
    current?: OrderedDishes,
): Promise<Receipt> {
    if (language === DEFAULT_LOCALE) {
        return receipt;
    }
    const dutch = current ?? (await readCustomerOrder(scope, orderId));
    const words = await readWords(
        scope,
        orderId,
        language,
        dutch,
        receipt.lines,
    );
    const packages = uniqueNames(
        dutch.lines.flatMap(({ id, package: ordered }) => {
            const name = words.get(id)?.packageName ?? undefined;
            return ordered ? [[ordered.name, name] as const] : [];
        }),
    );
    const removed = uniqueNames(
        dutch.removedDishes.map(({ id, name }) => [name, words.get(id)?.name]),
    );
    return {
        ...receipt,
        removedDishes: receipt.removedDishes.flatMap((dish) =>
            translatedAmounts(
                dish,
                dish.grossCents,
                removed,
                (id) => words.get(id)?.name,
            ).map(({ name, cents }) => ({
                name,
                grossCents: cents,
                sources: [],
            })),
        ),
        lines: receipt.lines.map((line) =>
            receiptLineAsRead(line, dutch, words, packages),
        ),
        packageDiscounts: receipt.packageDiscounts.flatMap((discount) =>
            translatedAmounts(discount, discount.cents, packages, (id) =>
                discount.name ? words.get(id)?.packageName : null,
            ).map((row) => ({ ...row, sources: [] })),
        ),
    };
}
