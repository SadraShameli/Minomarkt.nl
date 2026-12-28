import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    OrderAgainInput,
    OrderedAgain,
} from '@minomarkt/shared/shapes/checkout';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';
import type { OrderAgain, OrderLine } from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { withCartLock } from '~/lib/locks';
import { makeOnce } from '~/lib/make-once';
import { readProblem, throwProblem } from '~/lib/problem';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readSettings } from '~/modules/system/settings/read';
import { readCartView } from '~/workflows/cart-reading/read-cart-view';
import { startCart } from '~/workflows/cart-reading/start-cart';
import { againWhenShort } from '~/workflows/cart/again-when-short';
import { answerOnce } from '~/workflows/cart/change-cart';
import {
    type AcceptedLine,
    answersFrom,
    readShopNow,
    requireLinesNow,
    type WantedLine,
} from '~/workflows/cart/check-line';
import { linesOfCopy, newCopyKey } from '~/workflows/cart/package-lines';
import { readOpenCart, type ShopCart } from '~/workflows/cart/read-cart';
import { requireOwnCart } from '~/workflows/checkout/own-cart';
import {
    type AskedOrder,
    findAskedOrder,
} from '~/workflows/checkout/read-order-view';
import { linesInLanguage } from '~/workflows/menu/names-in-language';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';
import type { SalePackage } from '~/workflows/menu/read-catalogue';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';

import { AgainBasket } from './again-basket';
import { rememberLink } from './order-origin';

const PACKAGE_START = 'bundle_';

const CART_IS_FULL: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.PreorderOtherDay,
    ProblemCode.TooHeavy,
    ProblemCode.TooManyItems,
    ProblemCode.TooManyOfDish,
]);

type NotAdded = OrderAgain['skipped'][number];
type PackagedLine = OrderLine & {
    readonly package: NonNullable<OrderLine['package']>;
};

export interface AgainTools {
    readonly addressOf: (packageId: string) => Promise<string | null>;
    readonly check: (
        cart: ShopCart,
        wanted: readonly WantedLine[],
    ) => Promise<readonly AcceptedLine[]>;
    readonly packageForSale: (packageId: string) => Promise<SalePackage>;
}

interface AskedAgain {
    readonly actor: Actor;
    readonly asked: AskedOrder;
    readonly input: OrderAgainInput;
    readonly language: Locale;
}

interface AgainInCart {
    readonly cartId: string;
    readonly key: string;
    readonly lines: readonly OrderLine[];
}

async function problemOf(
    work: () => Promise<void>,
): Promise<ShopProblem | null> {
    try {
        await work();
        return null;
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        return problem;
    }
}

function answersOf({ choices, dishId, id, name }: OrderLine): ChoiceAnswers {
    return answersFrom(
        choices.map(({ choiceId, groupId, ...choice }) =>
            choiceId === null || groupId === null
                ? throwProblem(ProblemCode.ChoiceOff, {
                      choice: { id: choiceId ?? id, name: choice.label },
                      dish: { id: dishId ?? id, name },
                      group: { id: groupId ?? id, name: choice.groupTitle },
                  })
                : { ...choice, choiceId, groupId },
        ),
    );
}

function isPackaged(line: OrderLine): line is PackagedLine {
    return line.package !== null;
}

function isStillThePackage(
    { items }: SalePackage,
    lines: readonly PackagedLine[],
): boolean {
    return (
        items.length === lines.length &&
        items.every((item) =>
            lines.some(
                (line) =>
                    line.package.itemId === item.id &&
                    line.dishId === item.dishId &&
                    line.pieces === item.pieces,
            ),
        )
    );
}

function measuredPackage(
    { googleId, name, savingCents }: SalePackage,
    lines: readonly AcceptedLine[],
): MeasuredItem {
    const dishesCents = lines.reduce(
        (sum, { pieceCents, pieces }) => sum + pieceCents * pieces,
        0,
    );
    return {
        googleId: `${PACKAGE_START}${googleId}`,
        name,
        priceCents: dishesCents - savingCents,
        quantity: 1,
    };
}

export async function planAgain(
    cart: ShopCart,
    ordered: readonly OrderLine[],
    { addressOf, check, packageForSale }: AgainTools,
) {
    const basket = new AgainBasket(cart);
    const added: MeasuredItem[] = [];
    const skipped: NotAdded[] = [];
    const separated = new Map<string, NotAdded>();
    const lines = ordered.filter(({ pieces }) => pieces > 0);

    async function addDish(line: OrderLine): Promise<void> {
        const { address, dishId, googleId, id, name, pieces } = line;
        const problem = await problemOf(async () => {
            if (dishId === null) {
                throwProblem(ProblemCode.DishGone, { dish: { id, name } });
            }
            const accepted = await check(basket.cart, [
                { choices: answersOf(line), dishId, package: null, pieces },
            ]);
            basket.put(accepted, name);
            added.push({
                googleId: googleId ?? dishId,
                name,
                priceCents: accepted[0]?.pieceCents ?? 0,
                quantity: pieces,
            });
        });
        if (problem) {
            skipped.push({ address, name, problem });
        }
    }

    async function addCopy(copy: readonly PackagedLine[]): Promise<void> {
        const [first] = copy;
        if (!first) {
            return;
        }
        const { name, packageId } = first.package;
        const problem = await problemOf(async () => {
            if (packageId === null) {
                return throwProblem(ProblemCode.PackageGone, {});
            }
            const forSale = await packageForSale(packageId);
            if (!isStillThePackage(forSale, copy)) {
                throwProblem(ProblemCode.PackageIncomplete, {
                    package: { id: packageId, name },
                });
            }
            const accepted = await check(
                basket.cart,
                linesOfCopy(
                    forSale,
                    copy.map((line) => ({
                        choices: answersOf(line),
                        itemId: line.package.itemId ?? '',
                    })),
                    newCopyKey(),
                ),
            );
            basket.put(accepted, name);
            added.push(measuredPackage(forSale, accepted));
        });
        if (problem === null) {
            return;
        }
        const refused: NotAdded = {
            address: packageId === null ? null : await addressOf(packageId),
            name,
            problem,
        };
        if (CART_IS_FULL.has(problem.code)) {
            skipped.push(refused);
            return;
        }
        separated.set(packageId ?? name, refused);
        for (const line of copy) {
            await addDish(line);
        }
    }

    const copies = Map.groupBy(
        lines.filter(isPackaged),
        (line) => line.package.key,
    );
    for (const line of lines) {
        if (!isPackaged(line)) {
            await addDish(line);
            continue;
        }
        const { key } = line.package;
        const copy = copies.get(key);
        if (!copy) {
            continue;
        }
        copies.delete(key);
        await addCopy(copy);
    }
    const again: OrderAgain = {
        added,
        separated: [...separated.values()],
        skipped,
    };
    return { again, change: basket.change() };
}

const planAgainStep = createStep(
    'plan-order-again',
    async ({ cartId, lines }: AgainInCart, { container }) => {
        const open = await readOpenCart(container, cartId);
        const shop = await readShopNow(container, open);
        const packageOf = (packageId: string) =>
            shop.packages.find(({ id }) => id === packageId);
        return new StepResponse(
            await planAgain(open, lines, {
                addressOf: async (packageId) =>
                    packageOf(packageId)?.address ?? null,
                check: (cart, wanted) =>
                    requireLinesNow(container, shop, cart, wanted),
                packageForSale: async (packageId) =>
                    packageOf(packageId) ??
                    throwProblem(ProblemCode.PackageGone, {}),
            }),
        );
    },
);

const addAgain = createWorkflow(
    'order-again',
    (input: WorkflowData<AgainInCart>) => {
        const again = withCartLock(input.cartId, () => {
            const planned = planAgainStep(input);
            answerOnce(input, () =>
                transform({ planned }, (given) => given.planned.change),
            );
            return planned.again;
        });
        return new WorkflowResponse(again);
    },
);

async function findCart(
    scope: MedusaContainer,
    { actor, input: { cartId, key } }: AskedAgain,
): Promise<string> {
    if (cartId !== null) {
        const customerId =
            actor.kind === ActorKind.Customer ? actor.customerId : null;
        const problem = await problemOf(async () => {
            await requireOwnCart(scope, { cartId, customerId });
        });
        if (problem === null) {
            return cartId;
        }
    }
    return startCart(scope, { actor, channel: Channel.Site, key });
}

async function againInLanguage(
    scope: MedusaContainer,
    language: Locale,
    lines: readonly OrderLine[],
    again: OrderAgain,
): Promise<OrderAgain> {
    if (language === DEFAULT_LOCALE) {
        return again;
    }
    const words = await linesInLanguage(scope, language, lines);
    const names = new Map(
        lines.flatMap(({ name, package: ordered }, place) => {
            const shown = words[place];
            return [
                ...(ordered === null
                    ? []
                    : [[ordered.name, shown?.packageName] as const]),
                [name, shown?.name] as const,
            ];
        }),
    );
    const inWords = (refused: readonly NotAdded[]): Promise<NotAdded[]> =>
        Promise.all(
            refused.map(async ({ address, name, problem }) => ({
                address,
                name: names.get(name) ?? name,
                problem: await problemInLanguage(scope, language, problem),
            })),
        );
    const [separated, skipped] = await Promise.all([
        inWords(again.separated),
        inWords(again.skipped),
    ]);
    return { added: again.added, separated, skipped };
}

async function addToCart(
    scope: MedusaContainer,
    request: AskedAgain,
    orderId: string,
): Promise<OrderedAgain> {
    const { fromLink, key } = request.input;
    const [{ lines }, cartId] = await Promise.all([
        readCustomerOrder(scope, orderId),
        findCart(scope, request),
    ]);
    const { result: again } = await againWhenShort(() =>
        addAgain(scope).run({ input: { cartId, key, lines } }),
    );
    if (fromLink && again.added.length > 0) {
        await rememberLink(scope, cartId);
    }
    const [answer, cart] = await Promise.all([
        againInLanguage(scope, request.language, lines, again),
        readCartView(scope, cartId, request.language),
    ]);
    return { again: answer, cart, cartId };
}

export async function orderAgain(
    scope: MedusaContainer,
    request: AskedAgain,
): Promise<OrderedAgain> {
    const { asked, input } = request;
    const [orderId, ordering] = await Promise.all([
        findAskedOrder(scope, asked),
        readSettings(SettingGroup.Ordering),
    ]);
    if (!ordering.enabled) {
        return throwProblem(ProblemCode.OrderingOff, {
            reopensAt: comingOpening(ordering),
        });
    }
    return makeOnce(scope, `order-again:${orderId}:${input.key}`, () =>
        addToCart(scope, request, orderId),
    );
}
