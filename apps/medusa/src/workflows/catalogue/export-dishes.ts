import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { TermKind } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { toTable } from '~/workflows/reports/table-file';

import {
    DISH_COLUMNS,
    type DishSheet,
    ID_TITLE,
    makeNameBook,
    type NameBooks,
    NameKind,
    SEEN_STOCK_TITLE,
    STOCK_FIELD,
} from './dish-columns';
import { readDishVariantIds } from './dish-variant';
import { readDishList } from './read/read-dishes';
import { countedStock, readVariantStock } from './variant-stock';
import { readDishContents } from './write-version';

const EVERYTHING = { take: null } as const;

export interface Sheets {
    readonly books: NameBooks;
    readonly sheets: readonly DishSheet[];
}

async function readEverySheet(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<DishSheet[]> {
    const [contents, variantIds] = await Promise.all([
        readDishContents(scope, ids),
        readDishVariantIds(scope, ids),
    ]);
    const stock = await readVariantStock(scope, [...variantIds.values()]);
    return ids.map((id) => {
        const dish = contents.get(id);
        const variantId = variantIds.get(id);
        return dish && variantId
            ? { dish, id, stock: countedStock(stock.get(variantId)) }
            : throwProblem(ProblemCode.NotFound, {});
    });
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
    const sheets = await readEverySheet(
        scope,
        dishes.map(({ id }) => id),
    );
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
        [ID_TITLE, ...DISH_COLUMNS.map(({ title }) => title), SEEN_STOCK_TITLE],
        ...sheets.map((sheet) => [
            sheet.id,
            ...DISH_COLUMNS.map(({ cellOf }) => cellOf(sheet, books)),
            stockCell(sheet, books),
        ]),
    ]);
}
