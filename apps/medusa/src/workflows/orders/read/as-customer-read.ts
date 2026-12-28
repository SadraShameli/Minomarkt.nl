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
import { linesInLanguage, withWords } from '~/workflows/menu/names-in-language';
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
    const removed = removedDishes.map(({ id, name }) => ({
        choices: [],
        dishId: items.find((item) => item.id === id)?.product_id ?? null,
        id,
        name,
        package: null,
    }));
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
    languageOfPage?: Locale,
): Promise<Order> {
    const language = languageOfPage ?? (await languageOfOrder(scope, orderId));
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

function receiptLineAsRead(
    line: ReceiptLine,
    pairs: readonly (readonly [OrderLine, OrderLine])[],
    packages: ReadonlyMap<string, string>,
): ReceiptLine {
    const pair = pairs.find(
        ([dutch]) =>
            dutch.name === line.name &&
            line.choices.every(({ choiceId, label }) =>
                dutch.choices.some(
                    (choice) =>
                        choice.choiceId === choiceId && choice.label === label,
                ),
            ),
    );
    const { packageName } = line;
    return {
        ...line,
        packageName:
            packageName === null
                ? null
                : (packages.get(packageName) ?? packageName),
        ...(pair !== undefined && {
            name: pair[1].name,
            choices: line.choices.map((choice) => {
                const shown = pair[1].choices.find(
                    ({ choiceId }) => choiceId === choice.choiceId,
                );
                return shown === undefined
                    ? choice
                    : {
                          ...choice,
                          groupTitle: shown.groupTitle,
                          label: shown.label,
                      };
            }),
        }),
    };
}

export async function receiptAsCustomerRead(
    scope: MedusaContainer,
    orderId: string,
    receipt: Receipt,
): Promise<Receipt> {
    if ((await languageOfOrder(scope, orderId)) === DEFAULT_LOCALE) {
        return receipt;
    }
    const dutch = await readCustomerOrder(scope, orderId);
    const shown = await asCustomerRead(scope, orderId, dutch);
    const pairs = dutch.lines.flatMap((line, place) => {
        const other = shown.lines[place];
        return other === undefined ? [] : [[line, other] as const];
    });
    const packages = new Map(
        pairs.flatMap(([{ package: one }, { package: other }]) =>
            one === null || other === null
                ? []
                : [[one.name, other.name] as const],
        ),
    );
    const removed = new Map(
        dutch.removedDishes.map(({ name }, place) => [
            name,
            shown.removedDishes[place]?.name,
        ]),
    );
    return {
        ...receipt,
        removedDishes: receipt.removedDishes.map((dish) => ({
            ...dish,
            name: removed.get(dish.name) ?? dish.name,
        })),
        lines: receipt.lines.map((line) =>
            receiptLineAsRead(line, pairs, packages),
        ),
        packageDiscounts: receipt.packageDiscounts.map((discount) => ({
            ...discount,
            name: packages.get(discount.name) ?? discount.name,
        })),
    };
}
