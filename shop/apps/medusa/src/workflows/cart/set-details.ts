import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    refreshCartItemsWorkflow,
    updateCartsStep,
} from '@medusajs/medusa/core-flows';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import {
    type CartDetails,
    type CartNotes,
    POINTS_DISCOUNT,
    type SetDetailsInput,
} from '@minomarkt/shared/shapes/cart';
import { VatDay } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { withCartLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readOpenCart, type ShopCart } from './read-cart.ts';
import { writeNotes } from './write-notes.ts';

export const RefreshNeed = {
    None: 'none',
    Coupons: 'coupons',
    Vat: 'vat',
} as const;

export type RefreshNeed = (typeof RefreshNeed)[keyof typeof RefreshNeed];

export interface PlannedDetails {
    readonly contact: {
        email?: string | null;
        shipping_address?: {
            first_name?: string;
            id: string;
            last_name?: string;
            phone?: string;
        };
    };
    readonly notes: Partial<CartNotes>;
    readonly refresh: RefreshNeed;
}

type WaysToPay = Pick<OrderingSettings, 'payMethods' | 'vatDay' | 'waysToPay'>;

function withoutEmpty<Values extends object>(values: Values): Partial<Values> {
    return Object.fromEntries(
        Object.entries(values).filter(([, value]) => value !== undefined),
    ) as Partial<Values>;
}

export function requireWayThatIsOn(
    { method, way }: CartDetails,
    { payMethods, waysToPay }: WaysToPay,
): void {
    const isOn =
        (way === undefined || waysToPay.includes(way)) &&
        (method == null || payMethods.includes(method));
    if (!isOn) {
        throwProblem(ProblemCode.PaymentNotPossible, {});
    }
}

function contactOf(
    { addressId }: ShopCart,
    { email, firstName, lastName, phone }: CartDetails,
): PlannedDetails['contact'] {
    const address = withoutEmpty({
        first_name: firstName,
        last_name: lastName,
        phone,
    });
    const hasAddress = Object.keys(address).length > 0;
    if (hasAddress && addressId === null) {
        throw new Error('The cart has no address: make-cart gives it one.');
    }
    return {
        ...(email !== undefined && { email: email || null }),
        ...(hasAddress &&
            addressId !== null && {
                shipping_address: { ...address, id: addressId },
            }),
    };
}

function hasCoupon({ notes, promotions }: ShopCart): boolean {
    return (
        promotions.length > 0 ||
        notes.discountOrder.some((name) => name !== POINTS_DISCOUNT)
    );
}

function refreshFor(
    cart: ShopCart,
    { email, phone, pickup }: CartDetails,
    { vatDay }: WaysToPay,
    now: Date,
): RefreshNeed {
    const oldDay = cart.notes.pickup?.day ?? dayOf(now);
    if (
        vatDay === VatDay.PickupDay &&
        pickup !== undefined &&
        pickup.day !== oldDay
    ) {
        return RefreshNeed.Vat;
    }
    const isOtherPerson =
        (email !== undefined && (email || null) !== cart.email) ||
        (phone !== undefined && phone !== (cart.phone ?? ''));
    return isOtherPerson && hasCoupon(cart)
        ? RefreshNeed.Coupons
        : RefreshNeed.None;
}

export function planDetails(
    cart: ShopCart,
    details: CartDetails,
    ordering: WaysToPay,
    now: Date,
): PlannedDetails {
    requireWayThatIsOn(details, ordering);
    const { method, note, pickup, reviewNoticeShown, reviewRefused, way } =
        details;
    return {
        contact: contactOf(cart, details),
        notes: withoutEmpty({
            method,
            note,
            pickup,
            reviewNoticeShown,
            reviewRefused,
            way,
        }),
        refresh: refreshFor(cart, details, ordering, now),
    };
}

const planDetailsStep = createStep(
    'plan-details',
    async ({ cartId, details }: SetDetailsInput, { container }) =>
        new StepResponse(
            planDetails(
                await readOpenCart(container, cartId),
                details,
                await readSettings(SettingGroup.Ordering),
                new Date(),
            ),
        ),
);

export const setDetails = createWorkflow(
    'set-details',
    (input: WorkflowData<SetDetailsInput>) => {
        withCartLock(input.cartId, () => {
            const plan = planDetailsStep(input);
            updateCartsStep(
                transform({ input, plan }, (data) =>
                    Object.keys(data.plan.contact).length > 0
                        ? [{ id: data.input.cartId, ...data.plan.contact }]
                        : [],
                ),
            );
            writeNotes(
                transform({ input, plan }, (data) => ({
                    cartId: data.input.cartId,
                    notes: data.plan.notes,
                })),
            );
            when(
                'details-change-the-price',
                { plan },
                (data) => data.plan.refresh !== RefreshNeed.None,
            ).then(() => {
                refreshCartItemsWorkflow.runAsStep({
                    input: transform({ input, plan }, (data) => ({
                        cart_id: data.input.cartId,
                        force_refresh: data.plan.refresh === RefreshNeed.Vat,
                    })),
                });
            });
        });
        return new WorkflowResponse({ cartId: input.cartId });
    },
);
