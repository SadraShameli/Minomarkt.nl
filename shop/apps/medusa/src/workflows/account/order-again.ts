import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { packageSaving } from '@minomarkt/money';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { Package } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import {
    type OrderAgainInput,
    OrderedAgain,
} from '@minomarkt/shared/shapes/checkout';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';
import type { OrderAgain, OrderLine } from '@minomarkt/shared/shapes/order';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { withCartLock } from '~/lib/locks';
import { readProblem, throwProblem } from '~/lib/problem';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readSettings } from '~/modules/system/settings/read';
import { againWhenShort } from '../cart/again-when-short.ts';
import { answerOnce } from '../cart/change-cart.ts';
import {
    type AcceptedLine,
    answersFrom,
    requireLines,
    type WantedLine,
} from '../cart/check-line.ts';
import {
    linesOfCopy,
    newCopyKey,
    readPackageForSale,
} from '../cart/package-lines.ts';
import { readOpenCart, type ShopCart } from '../cart/read-cart.ts';
import { readCartView } from '../cart-reading/read-cart-view.ts';
import { startCart } from '../cart-reading/start-cart.ts';
import { requireOwnCart } from '../checkout/own-cart.ts';
import {
    type AskedOrder,
    findAskedOrder,
} from '../checkout/read-order-view.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';
import { AgainBasket } from './again-basket.ts';
import { rememberLink } from './order-origin.ts';

const PACKAGE_START = 'bundle_';
const ANSWER_KEPT_SECONDS = 60 * 60;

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
    readonly packageForSale: (packageId: string) => Promise<Package>;
}

interface AskedAgain {
    readonly actor: Actor;
    readonly asked: AskedOrder;
    readonly input: OrderAgainInput;
}

interface AgainInCart {
    readonly cartId: string;
    readonly key: string;
    readonly lines: readonly OrderLine[];
}

async function problemOf(work: () => Promise<void>): Promise<ShopProblem | null> {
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
    { items }: Package,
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
    { googleId, name, price }: Package,
    lines: readonly AcceptedLine[],
): MeasuredItem {
    const dishesCents = lines.reduce(
        (sum, { pieceCents, pieces }) => sum + pieceCents * pieces,
        0,
    );
    return {
        googleId: `${PACKAGE_START}${googleId}`,
        name,
        priceCents: dishesCents - packageSaving(dishesCents, price),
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
        if (copy) {
            copies.delete(key);
            await addCopy(copy);
        }
    }
    const again: OrderAgain = {
        added,
        separated: [...separated.values()],
        skipped,
    };
    return { again, change: basket.change() };
}

async function readPackageAddress(
    scope: MedusaContainer,
    packageId: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['handle'],
            filters: { id: packageId, status: ProductStatus.PUBLISHED },
        });
    return data[0]?.handle ?? null;
}

const planAgainStep = createStep(
    'plan-order-again',
    async ({ cartId, lines }: AgainInCart, { container }) =>
        new StepResponse(
            await planAgain(await readOpenCart(container, cartId), lines, {
                addressOf: (packageId) =>
                    readPackageAddress(container, packageId),
                check: (cart, wanted) => requireLines(container, cart, wanted),
                packageForSale: (packageId) =>
                    readPackageForSale(container, packageId),
            }),
        ),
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

async function readKept(
    scope: MedusaContainer,
    key: string,
): Promise<OrderedAgain | null> {
    const kept = OrderedAgain.safeParse(
        await scope.resolve(Modules.CACHING).get({ key }),
    );
    return kept.success ? kept.data : null;
}

export async function orderAgain(
    scope: MedusaContainer,
    request: AskedAgain,
): Promise<OrderedAgain> {
    const { asked, input } = request;
    const orderId = await findAskedOrder(scope, asked);
    const ordering = await readSettings(SettingGroup.Ordering);
    if (!ordering.enabled) {
        return throwProblem(ProblemCode.OrderingOff, {
            reopensAt: comingOpening(ordering),
        });
    }
    const answerKey = `order-again:${orderId}:${input.key}`;
    const kept = await readKept(scope, answerKey);
    if (kept) {
        return kept;
    }
    const { lines } = await readCustomerOrder(scope, orderId);
    const cartId = await findCart(scope, request);
    const { result: again } = await againWhenShort(() =>
        addAgain(scope).run({ input: { cartId, key: input.key, lines } }),
    );
    if (input.fromLink && again.added.length > 0) {
        await rememberLink(scope, cartId);
    }
    const answer: OrderedAgain = {
        again,
        cart: await readCartView(scope, cartId),
        cartId,
    };
    await scope
        .resolve(Modules.CACHING)
        .set({
            data: answer,
            key: answerKey,
            tags: [],
            ttl: ANSWER_KEPT_SECONDS,
        })
        .catch(captureException);
    return answer;
}
