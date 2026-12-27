import type {
    BrowserEvent,
    MeasuredItem,
} from '@minomarkt/shared/shapes/measuring';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    BrowserEventName,
    type DeliveryPlace,
    type FilterName,
    type ListName,
} from '@minomarkt/shared/values/measuring';
import { ConsentKind } from '@minomarkt/shared/values/people';
import type { FormKind } from '@minomarkt/shared/values/requests';

import { runsUntilRefused } from '~/features/consent/choice';
import { measure } from '~/lib/measure';

import type { MeasuredCart } from './items';
import { cartItems } from './items';
import { isPrivateAddress } from './private-address';
import type { ChosenPayment } from './reasons';
import { paymentTypeOf, rejectReasonOf } from './reasons';

const FORM_WITHOUT_TITLE = 'form';
const FILTER_SEPARATOR = ',';

type DetailsOf<Name extends BrowserEventName> = Omit<
    Extract<BrowserEvent, { name: Name }>,
    'name'
>;
export type ListedItem = DetailsOf<
    typeof BrowserEventName.ViewItemList
>['items'][number];
type Signer = { readonly isStaff: boolean };
type SentForm = { readonly form: FormKind; readonly title: string };

let isCheckoutCounted = false;

export function mayMeasureHere(): boolean {
    return (
        runsUntilRefused(ConsentKind.Statistics) &&
        !isPrivateAddress(window.location.href)
    );
}

function send(event: BrowserEvent): void {
    if (mayMeasureHere()) {
        measure(event);
    }
}

function valueOf(items: readonly MeasuredItem[]): number {
    return items.reduce(
        (sum, { priceCents, quantity }) => sum + priceCents * quantity,
        0,
    );
}

function sendChange(
    name:
        | typeof BrowserEventName.AddToCart
        | typeof BrowserEventName.RemoveFromCart,
    changed: readonly MeasuredItem[],
): void {
    const items = changed.filter(({ quantity }) => quantity > 0);
    if (items.length > 0) {
        send({ name, valueCents: valueOf(items), items });
    }
}

function basketOf(cart: MeasuredCart) {
    return {
        valueCents: cart.amounts.total.netCents,
        items: cartItems(cart),
    };
}

export function measureViewItemList(
    listName: ListName,
    items: ListedItem[],
): void {
    if (items.length > 0) {
        send({ name: BrowserEventName.ViewItemList, listName, items });
    }
}

export function measureSelectItem(listName: ListName, item: ListedItem): void {
    send({ name: BrowserEventName.SelectItem, listName, items: [item] });
}

export function measureViewItem(item: MeasuredItem): void {
    send({
        name: BrowserEventName.ViewItem,
        valueCents: item.priceCents,
        items: [{ ...item, quantity: 1 }],
    });
}

export function measureAddToCart(added: readonly MeasuredItem[]): void {
    sendChange(BrowserEventName.AddToCart, added);
}

export function measureRemoveFromCart(removed: readonly MeasuredItem[]): void {
    sendChange(BrowserEventName.RemoveFromCart, removed);
}

export function measureViewCart(cart: MeasuredCart): void {
    const basket = basketOf(cart);
    if (basket.items.length > 0) {
        send({ name: BrowserEventName.ViewCart, ...basket });
    }
}

export function measureBeginCheckout(cart: MeasuredCart): void {
    const basket = basketOf(cart);
    if (basket.items.length > 0 && !isCheckoutCounted) {
        isCheckoutCounted = true;
        send({ name: BrowserEventName.BeginCheckout, ...basket });
    }
}

export function startCheckoutAgain(): void {
    isCheckoutCounted = false;
}

export function measureAddPaymentInfo(
    cart: MeasuredCart,
    payment: ChosenPayment,
): void {
    const basket = basketOf(cart);
    if (basket.items.length > 0) {
        send({
            name: BrowserEventName.AddPaymentInfo,
            ...basket,
            paymentType: paymentTypeOf(payment),
        });
    }
}

export function measureCheckoutRejected(
    problem: Pick<ShopProblem, 'code'> | null,
): void {
    send({
        name: BrowserEventName.CheckoutRejected,
        reason: rejectReasonOf(problem),
    });
}

export function measureSelectPickupSlot(): void {
    send({ name: BrowserEventName.SelectPickupSlot });
}

export function measureCouponApplied(): void {
    send({ name: BrowserEventName.CouponApplied });
}

export function measureCouponRejected(): void {
    send({ name: BrowserEventName.CouponRejected });
}

export function measureAddToWishlist(item: MeasuredItem): void {
    send({
        name: BrowserEventName.AddToWishlist,
        valueCents: item.priceCents,
        items: [{ ...item, quantity: 1 }],
    });
}

export function measureRemoveFromWishlist(item: MeasuredItem): void {
    send({
        name: BrowserEventName.RemoveFromWishlist,
        valueCents: item.priceCents,
        items: [{ ...item, quantity: 1 }],
    });
}

export function measureFilterMenu(
    filterName: FilterName,
    chosen: readonly string[],
): void {
    const filterValue = chosen.filter(Boolean).join(FILTER_SEPARATOR);
    if (filterValue !== '') {
        send({ name: BrowserEventName.FilterMenu, filterName, filterValue });
    }
}

export function measureSearch(searchTerm: string): void {
    send({ name: BrowserEventName.Search, searchTerm });
}

export function measureLogin({ isStaff }: Signer): void {
    if (!isStaff) {
        send({ name: BrowserEventName.Login });
    }
}

export function measureSignUp({ isStaff }: Signer): void {
    if (!isStaff) {
        send({ name: BrowserEventName.SignUp });
    }
}

export function measureReviewSubmit({ isStaff }: Signer): void {
    if (!isStaff) {
        send({ name: BrowserEventName.ReviewSubmit });
    }
}

export function measureGenerateLead({ form, title }: SentForm): void {
    send({
        name: BrowserEventName.GenerateLead,
        form,
        formName: title.trim() || FORM_WITHOUT_TITLE,
    });
}

export function measureFormError({ form, title }: SentForm): void {
    send({
        name: BrowserEventName.FormError,
        form,
        formName: title.trim() || FORM_WITHOUT_TITLE,
    });
}

export function measureDeliveryClick(placement: DeliveryPlace): void {
    send({ name: BrowserEventName.DeliveryClick, placement });
}

export function measureWebVital(
    vital: DetailsOf<typeof BrowserEventName.WebVital>,
): void {
    send({ name: BrowserEventName.WebVital, ...vital });
}
