import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { priceOfPiece, roundToCents } from '@minomarkt/money';
import { cleanPhone } from '@minomarkt/shared/phone';
import {
    DetailFault,
    ProblemCode,
    type ProblemValues,
} from '@minomarkt/shared/problems';
import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { TotalChange } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { LineChoices } from '@minomarkt/shared/shapes/choices';
import type { PlaceOrderInput } from '@minomarkt/shared/shapes/order';
import { ContactInput } from '@minomarkt/shared/shapes/people';
import {
    DepositMode,
    TotalChangeKind,
    TotalChangeSubject,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { orderPassWorks } from '~/modules/system/order-pass';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readSettings } from '~/modules/system/settings/read';
import { calculateCart } from '../cart/apply-amounts.ts';
import { requireLinesToOrder } from '../cart/check-line.ts';
import { readCart } from '../cart/read-cart.ts';
import { requireWayThatIsOn } from '../cart/set-details.ts';
import { readPreorderDay } from '../hooks/complete-cart.ts';
import type { Placing } from './placing.ts';

export type OrderCartInput = Omit<PlaceOrderInput, 'cardToken'>;

type MissingFields = ProblemValues<typeof ProblemCode.DetailsMissing>['fields'];

interface ShownLine {
    readonly id: string;
    readonly name: string;
    readonly pieces: number;
    readonly pieceCents: number;
    readonly choicesCents: number;
}

interface ShownDiscount {
    readonly name: string;
    readonly cents: number;
}

export interface ShownCart {
    readonly lines: readonly ShownLine[];
    readonly discounts: readonly ShownDiscount[];
}

export interface CheckedCart {
    readonly needsPass: boolean;
    readonly preorderDay: Day | null;
    readonly shown: ShownCart;
}

export interface TotalQuestion {
    readonly checked: CheckedCart;
    readonly input: OrderCartInput;
}

const StoredCart = z.object({
    email: z.string().nullable(),
    shipping_address: z
        .object({
            first_name: z.string().nullable(),
            last_name: z.string().nullable(),
            phone: z.string().nullable(),
        })
        .nullish(),
    items: z
        .array(
            z.object({
                id: z.string(),
                title: z.string(),
                quantity: z.number(),
                unit_price: z.number(),
                metadata: z
                    .object({ choices: LineChoices.optional() })
                    .nullable(),
                adjustments: z
                    .array(
                        z.object({
                            amount: z.number(),
                            code: z.string().nullable(),
                            description: z.string().nullable(),
                        }),
                    )
                    .nullish(),
            }),
        )
        .nullish(),
});
type StoredCart = z.infer<typeof StoredCart>;

async function readStoredCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<StoredCart> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'cart',
                fields: [
                    'email',
                    'shipping_address.first_name',
                    'shipping_address.last_name',
                    'shipping_address.phone',
                    'items.id',
                    'items.title',
                    'items.quantity',
                    'items.unit_price',
                    'items.metadata',
                    'items.adjustments.amount',
                    'items.adjustments.code',
                    'items.adjustments.description',
                ],
                filters: { id: cartId },
            },
            { throwIfKeyNotFound: true },
        );
    return StoredCart.parse(data[0]);
}

function shownCartOf({ items }: StoredCart): ShownCart {
    const discounts = new Map<string, number>();
    for (const { adjustments } of items ?? []) {
        for (const { amount, code, description } of adjustments ?? []) {
            const name = code ?? description ?? '';
            discounts.set(
                name,
                (discounts.get(name) ?? 0) + roundToCents(amount),
            );
        }
    }
    return {
        lines: (items ?? []).map((item) => ({
            id: item.id,
            name: item.title,
            pieces: item.quantity,
            pieceCents: roundToCents(item.unit_price),
            choicesCents: priceOfPiece({
                choices: item.metadata?.choices ?? [],
                dishCents: 0,
            }),
        })),
        discounts: [...discounts].map(([name, cents]) => ({ name, cents })),
    };
}

function changeOfLine(
    before: ShownLine | undefined,
    after: ShownLine | undefined,
): TotalChange[] {
    const line = after ?? before;
    if (line === undefined) {
        return [];
    }
    const oldCents = (before?.pieceCents ?? 0) * (before?.pieces ?? 0);
    const newCents = (after?.pieceCents ?? 0) * (after?.pieces ?? 0);
    if (oldCents === newCents) {
        return [];
    }
    const isOnlyChoice =
        before !== undefined &&
        after !== undefined &&
        before.pieceCents - before.choicesCents ===
            after.pieceCents - after.choicesCents;
    return [
        {
            subject: TotalChangeSubject.Line,
            id: line.id,
            name: line.name,
            change:
                after === undefined
                    ? TotalChangeKind.Gone
                    : isOnlyChoice
                      ? TotalChangeKind.Choice
                      : TotalChangeKind.Price,
            oldCents,
            newCents,
        },
    ];
}

function changeOfDiscount(
    name: string,
    oldCents: number,
    newCents: number,
): TotalChange[] {
    return oldCents === newCents
        ? []
        : [
              {
                  subject: TotalChangeSubject.Discount,
                  id: name,
                  name,
                  change:
                      newCents === 0
                          ? TotalChangeKind.Gone
                          : TotalChangeKind.Discount,
                  oldCents,
                  newCents,
              },
          ];
}

function isSameChange(one: TotalChange, other: TotalChange): boolean {
    return (
        one.subject === other.subject &&
        one.id === other.id &&
        one.change === other.change &&
        one.newCents === other.newCents
    );
}

export function changesBetween(
    before: ShownCart,
    after: ShownCart,
    agreed: readonly TotalChange[],
): TotalChange[] {
    const lineIds = new Set(
        [...before.lines, ...after.lines].map(({ id }) => id),
    );
    const names = new Set(
        [...before.discounts, ...after.discounts].map(({ name }) => name),
    );
    const centsIn = ({ discounts }: ShownCart, name: string): number =>
        discounts.find((discount) => discount.name === name)?.cents ?? 0;
    return [
        ...[...lineIds].flatMap((id) =>
            changeOfLine(
                before.lines.find((line) => line.id === id),
                after.lines.find((line) => line.id === id),
            ),
        ),
        ...[...names].flatMap((name) =>
            changeOfDiscount(name, centsIn(before, name), centsIn(after, name)),
        ),
    ].filter((change) => !agreed.some((known) => isSameChange(known, change)));
}

export function requireDetails({
    email,
    shipping_address: address,
}: Pick<StoredCart, 'email' | 'shipping_address'>): void {
    const phone = address?.phone ?? '';
    const { error } = ContactInput.safeParse({
        firstName: address?.first_name ?? '',
        lastName: address?.last_name ?? '',
        phone,
        email,
    });
    const [first, ...others] = (error?.issues ?? []).flatMap(
        (issue): MissingFields => {
            const field = String(issue.path[0]);
            if (issue.code === 'too_small') {
                return [{ field, fault: DetailFault.Required }];
            }
            return issue.code === 'too_big'
                ? [
                      {
                          field,
                          fault: DetailFault.TooLong,
                          maximum: Number(issue.maximum),
                      },
                  ]
                : [];
        },
    );
    if (first !== undefined) {
        throwProblem(ProblemCode.DetailsMissing, { fields: [first, ...others] });
    }
    if (error) {
        throwProblem(ProblemCode.InvalidEmail, {});
    }
    if (cleanPhone(phone) === null) {
        throwProblem(ProblemCode.InvalidPhone, {});
    }
}

async function needsOrderPass(
    scope: MedusaContainer,
    { channel, orderPass }: OrderCartInput,
    ordering: OrderingSettings,
): Promise<boolean> {
    if (ordering.enabled || channel === Channel.Dashboard) {
        return false;
    }
    if (orderPass !== null && (await orderPassWorks(scope, orderPass))) {
        return true;
    }
    return throwProblem(ProblemCode.OrderingOff, {
        reopensAt: comingOpening(ordering),
    });
}

async function checkCartToOrder(
    scope: MedusaContainer,
    input: OrderCartInput,
): Promise<CheckedCart> {
    const { cartId, channel, method, pickupConfirmed, way } = input;
    const ordering = await readSettings(SettingGroup.Ordering, {
        fresh: true,
    });
    const needsPass = await needsOrderPass(scope, input, ordering);
    const [cart, stored] = await Promise.all([
        readCart(scope, cartId),
        readStoredCart(scope, cartId),
    ]);
    if (cart.lines.length === 0) {
        throwProblem(ProblemCode.CartEmpty, {});
    }
    requireDetails(stored);
    if (channel === Channel.Site && !pickupConfirmed) {
        throwProblem(ProblemCode.PickupNotConfirmed, {});
    }
    requireWayThatIsOn({ method, way }, ordering);
    const [{ coupons }, preorderDay] = await Promise.all([
        calculateCart(scope, cart),
        readPreorderDay(scope, cart),
        requireLinesToOrder(scope, cart),
    ]);
    const waiting = coupons.find(
        ({ problem }) => problem?.code === ProblemCode.CouponEmail,
    )?.problem;
    if (waiting) {
        throwProblem(waiting.code, waiting.values);
    }
    return {
        needsPass,
        preorderDay,
        shown: shownCartOf(stored),
    };
}

async function requireSameTotal(
    scope: MedusaContainer,
    { checked, input }: TotalQuestion,
): Promise<Placing> {
    const { cartId, expectedTotalCents, way } = input;
    const cart = await readCart(scope, cartId);
    const { amounts, depositMode } = await calculateCart(scope, cart);
    const totalCents = amounts.total.netCents;
    if (totalCents !== expectedTotalCents) {
        throwProblem(ProblemCode.TotalChanged, {
            oldCents: expectedTotalCents,
            newCents: totalCents,
            changes: changesBetween(
                checked.shown,
                shownCartOf(await readStoredCart(scope, cartId)),
                input.agreedChanges,
            ),
        });
    }
    return {
        actor: input.actor,
        channel: input.channel === Channel.Dashboard ? input.channel : Channel.Site,
        way,
        paysOnline: way === WayToPay.Online && totalCents > 0,
        origin: input.origin,
        measuring: input.measuring,
        preorderDay: checked.preorderDay,
        totalCents,
        lines: amounts.lines.map((line) => {
            const row = cart.lines.find(({ id }) => id === line.lineId);
            if (row === undefined) {
                throw new Error(`Cart ${cartId} has no line ${line.lineId}.`);
            }
            return {
                position: row.position,
                name: row.name,
                choices: row.choices,
                amounts: line,
                depositInPriceCents:
                    depositMode === DepositMode.Included
                        ? row.depositCents
                        : 0,
            };
        }),
    };
}

export const checkBeforeOrder = createStep(
    'check-before-order',
    async (input: OrderCartInput, { container }) =>
        new StepResponse(await checkCartToOrder(container, input)),
);

export const checkTotal = createStep(
    'check-total',
    async (question: TotalQuestion, { container }) =>
        new StepResponse(await requireSameTotal(container, question)),
);
