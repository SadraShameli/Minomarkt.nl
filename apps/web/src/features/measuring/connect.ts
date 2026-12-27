import { toEuros } from '@minomarkt/money';
import type {
    BrowserEvent,
    MeasuredItem,
} from '@minomarkt/shared/shapes/measuring';
import { BrowserEventName } from '@minomarkt/shared/shapes/measuring';
import { FormKind } from '@minomarkt/shared/values/requests';

const CURRENCY = 'EUR';

const FORM_NUMBERS: Readonly<Record<FormKind, number>> = {
    [FormKind.Catering]: 1,
    [FormKind.Contact]: 2,
    [FormKind.Newsletter]: 3,
};

type Push = Readonly<Record<string, unknown>>;

function eurosOf(cents: number): number {
    return Number(toEuros(cents));
}

function itemOf({ googleId, name, priceCents, quantity }: MeasuredItem) {
    return {
        item_id: googleId,
        item_name: name,
        price: eurosOf(priceCents),
        quantity,
    };
}

function shopPushes(
    event: BrowserEvent['name'],
    details: Push & { readonly items: readonly object[] },
): readonly Push[] {
    return [
        { ecommerce: null },
        { ecommerce: { currency: CURRENCY, ...details }, event },
    ];
}

export function pushesOf(event: BrowserEvent): readonly Push[] {
    switch (event.name) {
        case BrowserEventName.ViewItemList:
        case BrowserEventName.SelectItem: {
            return shopPushes(event.name, {
                item_list_name: event.listName,
                items: event.items.map((item) => ({
                    ...itemOf(item),
                    index: item.index,
                    item_list_name: event.listName,
                })),
            });
        }
        case BrowserEventName.AddPaymentInfo: {
            return shopPushes(event.name, {
                items: event.items.map(itemOf),
                payment_type: event.paymentType,
                value: eurosOf(event.valueCents),
            });
        }
        case BrowserEventName.AddToCart:
        case BrowserEventName.AddToWishlist:
        case BrowserEventName.BeginCheckout:
        case BrowserEventName.RemoveFromCart:
        case BrowserEventName.RemoveFromWishlist:
        case BrowserEventName.ViewCart:
        case BrowserEventName.ViewItem: {
            return shopPushes(event.name, {
                items: event.items.map(itemOf),
                value: eurosOf(event.valueCents),
            });
        }
        case BrowserEventName.CheckoutRejected: {
            return [{ event: event.name, reason: event.reason }];
        }
        case BrowserEventName.FilterMenu: {
            return [
                {
                    event: event.name,
                    facet_name: event.filterName,
                    facet_value: event.filterValue,
                },
            ];
        }
        case BrowserEventName.Search: {
            return [{ event: event.name, search_term: event.searchTerm }];
        }
        case BrowserEventName.GenerateLead:
        case BrowserEventName.FormError: {
            return [
                {
                    event: event.name,
                    form_id: FORM_NUMBERS[event.form],
                    form_name: event.formName,
                },
            ];
        }
        case BrowserEventName.DeliveryClick: {
            return [{ event: event.name, placement: event.placement }];
        }
        case BrowserEventName.WebVital: {
            return [
                {
                    device_type: event.deviceType,
                    event: event.name,
                    metric_delta: event.metricDelta,
                    metric_id: event.metricId,
                    metric_name: event.metricName,
                    metric_rating: event.metricRating,
                    metric_value: event.metricValue,
                    navigation_type: event.navigationType,
                    page_type: event.pageType,
                },
            ];
        }
        case BrowserEventName.CouponApplied:
        case BrowserEventName.CouponRejected:
        case BrowserEventName.Login:
        case BrowserEventName.ReviewSubmit:
        case BrowserEventName.SelectPickupSlot:
        case BrowserEventName.SignUp: {
            return [{ event: event.name }];
        }
    }
}

export function pushToDataLayer(...pushes: readonly Push[]): void {
    const dataLayer = window.dataLayer ?? [];
    Object.assign(window, { dataLayer });
    dataLayer.push(...pushes);
}

export function sendToDataLayer(event: BrowserEvent): void {
    pushToDataLayer(...pushesOf(event));
}
