import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { priceOfPiece } from '@minomarkt/money';
import { checkChoices } from '@minomarkt/shared/choices/check-choices';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PackageLine } from '@minomarkt/shared/shapes/catalogue';
import type {
    ChoiceAnswers,
    LineChoices,
} from '@minomarkt/shared/shapes/choices';
import type {
    ProblemValues,
    ShopProblem,
} from '@minomarkt/shared/shapes/problem';
import { DishAvailability, TermKind } from '@minomarkt/shared/values/catalogue';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { takeTurns } from '~/lib/do-each';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { readSettings } from '~/modules/system/settings/read';
import { isOrderable } from '~/workflows/menu/dish-state';
import {
    assemblePackages,
    assembleSale,
    type SaleDish,
    type SalePackage,
} from '~/workflows/menu/read-catalogue';
import {
    readStoredPackages,
    readStoredSale,
    type StoredSale,
    variantOf,
} from '~/workflows/menu/stored-catalogue';

import { checkLimits, type OrderLimits } from './check-limits';
import type { CartRow, ShopCart } from './read-cart';

export interface DishForSale<SoldDish extends SaleDish = SaleDish> {
    readonly choiceVariantIds: ReadonlyMap<string, string>;
    readonly dish: SoldDish;
    readonly variantId: string;
}

export interface SaleNow<SoldDish extends SaleDish = SaleDish> {
    readonly dishes: ReadonlyMap<string, DishForSale<SoldDish>>;
    readonly stock: ReadonlyMap<string, number>;
}

export interface WantedLine {
    readonly choices: ChoiceAnswers;
    readonly dishId: string;
    readonly package: PackageLine | null;
    readonly pieces: number;
}

export interface AcceptedLine {
    readonly choices: LineChoices;
    readonly dishId: string;
    readonly package: PackageLine | null;
    readonly pieceCents: number;
    readonly pieces: number;
    readonly variantId: string;
}

export interface LineChange {
    readonly allergenIdsToAvoid: readonly string[];
    readonly cart: Pick<ShopCart, 'lines'>;
    readonly leavingIds: readonly string[];
    readonly limits: OrderLimits;
    readonly sale: SaleNow;
    readonly wanted: readonly WantedLine[];
}

export interface ShopNow extends Pick<
    LineChange,
    'allergenIdsToAvoid' | 'limits' | 'sale'
> {
    readonly packages: readonly SalePackage[];
}

type PlacedLine = Pick<CartRow, 'choices' | 'dishId' | 'name' | 'pieces'>;

type LineCheck =
    { readonly line: AcceptedLine } | { readonly problem: ShopProblem };

export type LinesCheck =
    | { readonly lines: readonly AcceptedLine[] }
    | { readonly problem: ShopProblem };

export function answersFrom(choices: LineChoices): ChoiceAnswers {
    return [...Map.groupBy(choices, ({ groupId }) => groupId)].map(
        ([groupId, ofGroup]) => ({
            choiceIds: ofGroup.map(({ choiceId }) => choiceId),
            groupId,
        }),
    );
}

export function isSameDish(
    one: Pick<AcceptedLine, 'choices' | 'dishId' | 'package'>,
    other: Pick<AcceptedLine, 'choices' | 'dishId' | 'package'>,
): boolean {
    const chosenIn = (choices: LineChoices): Set<string> =>
        new Set(
            choices.map(({ choiceId, groupId }) => `${groupId}:${choiceId}`),
        );
    return (
        one.package === null &&
        other.package === null &&
        one.dishId === other.dishId &&
        chosenIn(one.choices).symmetricDifference(chosenIn(other.choices))
            .size === 0
    );
}

function namedOf({ id, name }: SaleDish) {
    return { id, name };
}

function whyNotOrderable(dish: SaleDish): ShopProblem | null {
    if (isOrderable(dish)) {
        return null;
    }
    const { availability, preorder, stock } = dish;
    if (availability === DishAvailability.PreorderClosed && preorder !== null) {
        return {
            code: ProblemCode.PreorderTooLate,
            values: { deadline: preorder.orderUntil, dish: namedOf(dish) },
        };
    }
    return stock === 0
        ? {
              code: ProblemCode.NotEnoughStock,
              values: { item: namedOf(dish), left: 0 },
          }
        : { code: ProblemCode.DishOff, values: { dish: namedOf(dish) } };
}

function checkAllergens(
    dish: SaleDish,
    allergenIdsToAvoid: readonly string[],
): ShopProblem | null {
    const allergens = dish.terms
        .filter(
            ({ id, kind }) =>
                kind === TermKind.Allergen && allergenIdsToAvoid.includes(id),
        )
        .map(({ id, name }) => ({ id, name }));
    return allergens.length === 0
        ? null
        : {
              code: ProblemCode.HasYourAllergen,
              values: { allergens, choice: null, dish: namedOf(dish) },
          };
}

function checkOneLine(
    { choices: answers, dishId, package: copy, pieces }: WantedLine,
    { dishes }: SaleNow,
    allergenIdsToAvoid: readonly string[],
): LineCheck {
    const found = dishes.get(dishId);
    if (found === undefined) {
        return {
            problem: {
                code: ProblemCode.DishGone,
                values: { dish: { id: dishId, name: '' } },
            },
        };
    }
    const { dish, variantId } = found;
    const { choices, problems } = checkChoices(
        dish,
        answers,
        allergenIdsToAvoid,
    );
    const problem =
        whyNotOrderable(dish) ??
        checkAllergens(dish, allergenIdsToAvoid) ??
        problems[0]?.problem;
    if (problem) {
        return { problem };
    }
    const dishCents = dish.offer?.priceCents ?? dish.priceCents ?? 0;
    return {
        line: {
            choices,
            dishId,
            package: copy,
            pieceCents: priceOfPiece({ choices, dishCents }),
            pieces,
            variantId,
        },
    };
}

interface NeededStock {
    readonly item: ProblemValues<typeof ProblemCode.NotEnoughStock>['item'];
    readonly pieces: number;
    readonly variantId: string;
}

function stockNeededBy(
    { choices, dishId, name, pieces }: PlacedLine,
    { dishes }: SaleNow,
): NeededStock[] {
    const found = dishes.get(dishId);
    return found === undefined
        ? []
        : [
              {
                  item: { id: dishId, name },
                  pieces,
                  variantId: found.variantId,
              },
              ...choices.flatMap(({ choiceId, label }) => {
                  const variantId = found.choiceVariantIds.get(choiceId);
                  return variantId === undefined
                      ? []
                      : [
                            {
                                item: { id: choiceId, name: label },
                                pieces,
                                variantId,
                            },
                        ];
              }),
          ];
}

function piecesPerVariant(
    lines: readonly PlacedLine[],
    sale: SaleNow,
): Map<string, number> {
    const pieces = new Map<string, number>();
    for (const line of lines) {
        for (const needed of stockNeededBy(line, sale)) {
            pieces.set(
                needed.variantId,
                (pieces.get(needed.variantId) ?? 0) + needed.pieces,
            );
        }
    }
    return pieces;
}

function checkStock(
    before: readonly PlacedLine[],
    staying: readonly PlacedLine[],
    added: readonly PlacedLine[],
    sale: SaleNow,
): ShopProblem | null {
    const neededBefore = piecesPerVariant(before, sale);
    const neededByOthers = piecesPerVariant(staying, sale);
    const neededNow = piecesPerVariant([...staying, ...added], sale);
    for (const { item, variantId } of added.flatMap((line) =>
        stockNeededBy(line, sale),
    )) {
        const stock = sale.stock.get(variantId);
        const needed = neededNow.get(variantId) ?? 0;
        const isMore = needed > (neededBefore.get(variantId) ?? 0);
        if (stock !== undefined && isMore && needed > stock) {
            const others = neededByOthers.get(variantId) ?? 0;
            return {
                code: ProblemCode.NotEnoughStock,
                values: { item, left: Math.max(0, stock - others) },
            };
        }
    }
    return null;
}

function checkPreorderDay(
    staying: readonly PlacedLine[],
    added: readonly PlacedLine[],
    { dishes }: SaleNow,
): ShopProblem | null {
    let day: string | null = null;
    for (const { dishId, name } of [...staying, ...added]) {
        const ownDay = dishes.get(dishId)?.dish.preorder?.day ?? null;
        if (day !== null && ownDay !== null && ownDay !== day) {
            return {
                code: ProblemCode.PreorderOtherDay,
                values: { day, dish: { id: dishId, name } },
            };
        }
        day ??= ownDay;
    }
    return null;
}

function piecesOf(lines: readonly PlacedLine[]): number {
    return lines.reduce((sum, { pieces }) => sum + pieces, 0);
}

export function checkLines({
    allergenIdsToAvoid,
    cart,
    leavingIds,
    limits,
    sale,
    wanted,
}: LineChange): LinesCheck {
    const lines: AcceptedLine[] = [];
    for (const line of wanted) {
        const checked = checkOneLine(line, sale, allergenIdsToAvoid);
        if ('problem' in checked) {
            return checked;
        }
        lines.push(checked.line);
    }
    const staying = cart.lines.filter(({ id }) => !leavingIds.includes(id));
    const added = lines.map(({ choices, dishId, pieces }) => ({
        choices,
        dishId,
        name: sale.dishes.get(dishId)?.dish.name ?? '',
        pieces,
    }));
    const after = [...staying, ...added];
    const isMore = piecesOf(after) > piecesOf(cart.lines);
    const problem =
        checkStock(cart.lines, staying, added, sale) ??
        (isMore
            ? checkLimits(
                  after.map(({ dishId, name, pieces }) => {
                      const dish = sale.dishes.get(dishId)?.dish;
                      return {
                          dishId,
                          name,
                          onePerOrder: dish?.onePerOrder ?? false,
                          pieces,
                          weightGrams: dish?.weightGrams ?? null,
                      };
                  }),
                  limits,
              )[0]
            : null) ??
        checkPreorderDay(staying, added, sale);
    return problem ? { problem } : { lines };
}

export function saleOf<SoldDish extends SaleDish>(
    stored: StoredSale,
    dishes: readonly SoldDish[],
): SaleNow<SoldDish> {
    const variantIds = new Map(
        stored.dishes.map((product) => [
            product.id,
            variantOf(product, stored.dishChoices)?.id,
        ]),
    );
    const sharedVariantIds = stored.choices.map(
        ({ id, variant_id }) => [id, variant_id] as const,
    );
    const ownVariantIds = Map.groupBy(
        stored.dishChoices,
        ({ product_id }) => product_id,
    );
    return {
        dishes: new Map(
            dishes.flatMap((dish) => {
                const variantId = variantIds.get(dish.id);
                return variantId === undefined
                    ? []
                    : [
                          [
                              dish.id,
                              {
                                  choiceVariantIds: new Map([
                                      ...sharedVariantIds,
                                      ...(
                                          ownVariantIds.get(dish.id) ?? []
                                      ).flatMap(({ choice_id, variant_id }) =>
                                          variant_id === null
                                              ? []
                                              : [
                                                    [
                                                        choice_id,
                                                        variant_id,
                                                    ] as const,
                                                ],
                                      ),
                                  ]),
                                  dish,
                                  variantId,
                              },
                          ] as const,
                      ];
            }),
        ),
        stock: stored.stock,
    };
}

async function readSaleNow(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<SaleNow> {
    const now = new Date();
    const stored = await readStoredSale(scope, now, dishIds);
    return saleOf(stored, assembleSale(stored, now));
}

export async function readAllergensToAvoid(
    scope: MedusaContainer,
    { customer }: ShopCart,
): Promise<string[]> {
    if (customer === null) {
        return [];
    }
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles({ customer_id: customer.id }, { take: 1 });
    return profile?.allergens ?? [];
}

export async function nameMissingDish(
    scope: MedusaContainer,
    problem: ShopProblem,
): Promise<ShopProblem> {
    if (problem.code !== ProblemCode.DishGone) {
        return problem;
    }
    const { id } = problem.values.dish;
    const [product] = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id },
            { select: ['deleted_at', 'id', 'title'], withDeleted: true },
        );
    return product === undefined
        ? problem
        : {
              code: product.deleted_at
                  ? ProblemCode.DishGone
                  : ProblemCode.DishOff,
              values: { dish: { id, name: product.title } },
          };
}

export async function readShopNow(
    scope: MedusaContainer,
    cart: ShopCart,
): Promise<ShopNow> {
    const now = new Date();
    const turn = takeTurns();
    const [stored, contents, limits, allergenIdsToAvoid] = await Promise.all([
        readStoredSale(scope, now, null, turn),
        readStoredPackages(scope, null, turn),
        readSettings(SettingGroup.Ordering),
        turn(() => readAllergensToAvoid(scope, cart)),
    ]);
    const dishes = assembleSale(stored, now);
    return {
        allergenIdsToAvoid,
        limits,
        packages: assemblePackages(dishes, { ...stored, ...contents }),
        sale: saleOf(stored, dishes),
    };
}

async function acceptLines(
    scope: MedusaContainer,
    change: LineChange,
): Promise<readonly AcceptedLine[]> {
    const checked = checkLines(change);
    if ('problem' in checked) {
        const { code, values } = await nameMissingDish(scope, checked.problem);
        return throwProblem(code, values);
    }
    return checked.lines;
}

export function requireLinesNow(
    scope: MedusaContainer,
    { allergenIdsToAvoid, limits, sale }: ShopNow,
    cart: ShopCart,
    wanted: readonly WantedLine[],
): Promise<readonly AcceptedLine[]> {
    return acceptLines(scope, {
        allergenIdsToAvoid,
        cart,
        leavingIds: [],
        limits,
        sale,
        wanted,
    });
}

function dishIdsOf(lines: readonly { readonly dishId: string }[]): string[] {
    return [...new Set(lines.map(({ dishId }) => dishId))];
}

export async function requireLines(
    scope: MedusaContainer,
    cart: ShopCart,
    wanted: readonly WantedLine[],
    leavingIds: readonly string[] = [],
): Promise<readonly AcceptedLine[]> {
    const [allergenIdsToAvoid, limits, sale] = await Promise.all([
        readAllergensToAvoid(scope, cart),
        readSettings(SettingGroup.Ordering),
        readSaleNow(scope, dishIdsOf([...cart.lines, ...wanted])),
    ]);
    return acceptLines(scope, {
        allergenIdsToAvoid,
        cart,
        leavingIds,
        limits,
        sale,
        wanted,
    });
}

export async function requireLinesToOrder(
    scope: MedusaContainer,
    { lines }: Pick<ShopCart, 'lines'>,
): Promise<void> {
    const [limits, sale] = await Promise.all([
        readSettings(SettingGroup.Ordering),
        readSaleNow(scope, dishIdsOf(lines)),
    ]);
    await acceptLines(scope, {
        allergenIdsToAvoid: [],
        cart: { lines: [] },
        leavingIds: [],
        limits,
        sale,
        wanted: lines.map((line) => ({
            choices: answersFrom(line.choices),
            dishId: line.dishId,
            package: line.package,
            pieces: line.pieces,
        })),
    });
}
