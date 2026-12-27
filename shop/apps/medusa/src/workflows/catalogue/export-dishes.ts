import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { TermKind } from '@minomarkt/shared/values/catalogue';

import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { toTable } from '../reports/table-file.ts';
import {
    DISH_COLUMNS,
    type DishSheet,
    ID_TITLE,
    makeNameBook,
    type NameBooks,
    NameKind,
    SEEN_STOCK_TITLE,
    STOCK_FIELD,
} from './dish-columns.ts';
import { readDishVariantId } from './dish-variant.ts';
import { readDishList } from './read/read-dishes.ts';
import { readDishStock } from './set-dish-stock.ts';
import { readDishContent } from './write-version.ts';

const DISHES_AT_ONCE = 10;
const EVERYTHING = { take: null } as const;

export interface Sheets {
    readonly books: NameBooks;
    readonly sheets: readonly DishSheet[];
}

async function readSheet(
    scope: MedusaContainer,
    id: string,
): Promise<DishSheet> {
    const [dish, stock] = await Promise.all([
        readDishContent(scope, id),
        readDishStock(scope, await readDishVariantId(scope, id)),
    ]);
    return { dish, id, stock: stock.number };
}

export async function readSheets(scope: MedusaContainer): Promise<Sheets> {
    const products = scope.resolve(Modules.PRODUCT);
    const [dishes, categories, tags, terms, groups] = await Promise.all([
        readDishList(scope),
        products.listProductCategories(
            {},
            { ...EVERYTHING, select: ['id', 'name'] },
        ),
        products.listProductTags(
            {},
            { ...EVERYTHING, select: ['id', 'value'] },
        ),
        scope
            .resolve<DishService>(DISH_MODULE)
            .listDishTerms(
                {},
                { ...EVERYTHING, select: ['id', 'kind', 'name'] },
            ),
        scope
            .resolve<ChoicesService>(CHOICES_MODULE)
            .listChoiceGroups(
                {},
                { ...EVERYTHING, select: ['id', 'staff_name'] },
            ),
    ]);
    const termsOf = (kind: TermKind) =>
        makeNameBook(terms.filter((term) => term.kind === kind));
    const sheets: DishSheet[] = [];
    for (let start = 0; start < dishes.length; start += DISHES_AT_ONCE) {
        const some = dishes.slice(start, start + DISHES_AT_ONCE);
        sheets.push(
            ...(await Promise.all(some.map(({ id }) => readSheet(scope, id)))),
        );
    }
    return {
        books: {
            [NameKind.Allergen]: termsOf(TermKind.Allergen),
            [NameKind.Category]: makeNameBook(categories),
            [NameKind.ChoiceGroup]: makeNameBook(
                groups.map(({ id, staff_name }) => ({ id, name: staff_name })),
            ),
            [NameKind.Diet]: termsOf(TermKind.Diet),
            [NameKind.Dish]: makeNameBook(
                dishes.map(({ address, id }) => ({ id, name: address })),
            ),
            [NameKind.Ingredient]: termsOf(TermKind.Ingredient),
            [NameKind.Tag]: makeNameBook(
                tags.map(({ id, value }) => ({ id, name: value })),
            ),
        },
        sheets,
    };
}

function stockCell(sheet: DishSheet, books: NameBooks): string {
    const column = DISH_COLUMNS.find(({ field }) => field === STOCK_FIELD);
    return column?.cellOf(sheet, books) ?? '';
}

export async function exportDishes(scope: MedusaContainer): Promise<string> {
    const { books, sheets } = await readSheets(scope);
    return toTable([
        [
            ID_TITLE,
            ...DISH_COLUMNS.map(({ title }) => title),
            SEEN_STOCK_TITLE,
        ],
        ...sheets.map((sheet) => [
            sheet.id,
            ...DISH_COLUMNS.map(({ cellOf }) => cellOf(sheet, books)),
            stockCell(sheet, books),
        ]),
    ]);
}
