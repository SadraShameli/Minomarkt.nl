import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { SetDetailsInput } from '@minomarkt/shared/shapes/cart';
import type { CartDetails } from '@minomarkt/shared/shapes/cart-details';
import { POINTS_DISCOUNT, VatDay } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';

import { codesOf } from './apply-amounts';
import {
    type CartChange,
    type CartContact,
    changeCartOnce,
    changeOf,
    REFRESH,
} from './change-cart';
import { dependOnPerson } from './check-coupon';
import { readOpenSavedCart, type SavedCart } from './read-cart';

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
    { addressId }: SavedCart,
    { email, firstName, lastName, phone }: CartDetails,
): CartContact {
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

function hasCoupon({ notes, promotions }: SavedCart): boolean {
    return (
        promotions.length > 0 ||
        notes.discountOrder.some((name) => name !== POINTS_DISCOUNT)
    );
}

function refreshFor(
    cart: SavedCart,
    { email, phone, pickup }: CartDetails,
    { vatDay }: WaysToPay,
    now: Date,
): CartChange['refresh'] {
    const oldDay = cart.notes.pickup?.day ?? dayOf(now);
    if (
        vatDay === VatDay.PickupDay &&
        pickup !== undefined &&
        pickup.day !== oldDay
    ) {
        return { ...REFRESH, newVat: true };
    }
    const isOtherPerson =
        (email !== undefined && (email || null) !== cart.email) ||
        (phone !== undefined && phone !== (cart.phone ?? ''));
    return isOtherPerson && hasCoupon(cart) ? REFRESH : null;
}

export function planDetails(
    cart: SavedCart,
    details: CartDetails,
    ordering: WaysToPay,
    now: Date,
): CartChange {
    requireWayThatIsOn(details, ordering);
    const { method, note, pickup, pickupByShop, way } = details;
    return changeOf(cart.id, {
        answer: cart.id,
        contact: contactOf(cart, details),
        notes: withoutEmpty({
            method,
            note,
            pickup,
            pickupByShop,
            way,
        }),
        refresh: refreshFor(cart, details, ordering, now),
    });
}

const planDetailsStep = createStep(
    'plan-details',
    async ({ cartId, details }: SetDetailsInput, { container }) => {
        const [cart, ordering] = await Promise.all([
            readOpenSavedCart(container, cartId),
            readSettings(SettingGroup.Ordering),
        ]);
        const change = planDetails(cart, details, ordering, new Date());
        const changesNothing =
            change.refresh?.newVat === false &&
            !(await dependOnPerson(container, codesOf(cart)));
        return new StepResponse(
            changesNothing ? { ...change, refresh: null } : change,
        );
    },
);

export const setDetails = createWorkflow(
    'set-details',
    (input: WorkflowData<SetDetailsInput>) => {
        const cartId = changeCartOnce(input, () => planDetailsStep(input));
        return new WorkflowResponse({ cartId });
    },
);
