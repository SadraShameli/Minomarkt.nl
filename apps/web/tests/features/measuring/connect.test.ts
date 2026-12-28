import { BrowserEvent } from '@minomarkt/shared/shapes/measuring';
import {
    BrowserEventName,
    DeliveryPlace,
    DeviceType,
    FilterName,
    ListName,
    NavigationType,
    PageType,
    PaymentType,
    RejectReason,
    VitalRating,
    WebVital,
} from '@minomarkt/shared/values/measuring';
import { FormKind } from '@minomarkt/shared/values/requests';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pushesOf, sendToDataLayer } from '~/features/measuring/connect';

const Name = BrowserEventName;
const item = {
    googleId: '101',
    name: 'Pizza Margherita',
    priceCents: 1050,
    quantity: 2,
};
const sentItem = {
    item_id: '101',
    item_name: 'Pizza Margherita',
    price: 10.5,
    quantity: 2,
};
const listed = { ...item, index: 3, quantity: 1 };
const sentListed = {
    ...sentItem,
    index: 3,
    item_list_name: 'catalogue',
    quantity: 1,
};
const basket = { items: [item], valueCents: 2100 };
const sentBasket = { currency: 'EUR', items: [sentItem], value: 21 };

const SHOP_EVENTS: [BrowserEvent, object][] = [
    [
        {
            items: [listed],
            listName: ListName.Catalogue,
            name: Name.ViewItemList,
        },
        {
            currency: 'EUR',
            item_list_name: 'catalogue',
            items: [sentListed],
        },
    ],
    [
        {
            items: [listed],
            listName: ListName.Catalogue,
            name: Name.SelectItem,
        },
        {
            currency: 'EUR',
            item_list_name: 'catalogue',
            items: [sentListed],
        },
    ],
    [{ ...basket, name: Name.ViewItem }, sentBasket],
    [{ ...basket, name: Name.AddToCart }, sentBasket],
    [{ ...basket, name: Name.RemoveFromCart }, sentBasket],
    [{ ...basket, name: Name.ViewCart }, sentBasket],
    [{ ...basket, name: Name.BeginCheckout }, sentBasket],
    [{ ...basket, name: Name.AddToWishlist }, sentBasket],
    [{ ...basket, name: Name.RemoveFromWishlist }, sentBasket],
    [
        {
            ...basket,
            name: Name.AddPaymentInfo,
            paymentType: PaymentType.Ideal,
        },
        { ...sentBasket, payment_type: 'mollie_wc_gateway_ideal' },
    ],
];

const OTHER_EVENTS: [BrowserEvent, object][] = [
    [
        { name: Name.CheckoutRejected, reason: RejectReason.PickupSlotFull },
        { reason: 'pickup_slot_full' },
    ],
    [{ name: Name.SelectPickupSlot }, {}],
    [{ name: Name.CouponApplied }, {}],
    [{ name: Name.CouponRejected }, {}],
    [
        {
            filterName: FilterName.ProductCategory,
            filterValue: 'pizza,wraps',
            name: Name.FilterMenu,
        },
        { facet_name: 'product_category', facet_value: 'pizza,wraps' },
    ],
    [
        { name: Name.Search, searchTerm: 'kapsalon' },
        { search_term: 'kapsalon' },
    ],
    [{ name: Name.Login }, {}],
    [{ name: Name.SignUp }, {}],
    [{ name: Name.ReviewSubmit }, {}],
    [
        {
            form: FormKind.Catering,
            formName: 'Aanvraag',
            name: Name.GenerateLead,
        },
        { form_id: 1, form_name: 'Aanvraag' },
    ],
    [
        {
            form: FormKind.Newsletter,
            formName: 'newsletter',
            name: Name.FormError,
        },
        { form_id: 3, form_name: 'newsletter' },
    ],
    [
        { name: Name.DeliveryClick, placement: DeliveryPlace.OrderBar },
        { placement: 'order_bar' },
    ],
    [
        {
            deviceType: DeviceType.Mobile,
            metricDelta: 1.5,
            metricId: 'v1',
            metricName: WebVital.LargestContentfulPaint,
            metricRating: VitalRating.Good,
            metricValue: 1200.1235,
            name: Name.WebVital,
            navigationType: NavigationType.Navigate,
            pageType: PageType.Home,
        },
        {
            device_type: 'mobile',
            metric_delta: 1.5,
            metric_id: 'v1',
            metric_name: 'LCP',
            metric_rating: 'good',
            metric_value: 1200.1235,
            navigation_type: 'navigate',
            page_type: 'home',
        },
    ],
];

describe('what the data layer gets', () => {
    it.each(SHOP_EVENTS)('empties the shop part first: %j', (event, sent) => {
        expect(pushesOf(BrowserEvent.parse(event))).toEqual([
            { ecommerce: null },
            { ecommerce: sent, event: event.name },
        ]);
    });

    it.each(OTHER_EVENTS)('gets one push: %j', (event, sent) => {
        expect(pushesOf(BrowserEvent.parse(event))).toEqual([
            { event: event.name, ...sent },
        ]);
    });

    it('covers every event', () => {
        const covered = [...SHOP_EVENTS, ...OTHER_EVENTS].map(
            ([{ name }]) => name,
        );
        expect(new Set(covered)).toEqual(new Set(Object.values(Name)));
    });
});

describe('events that waited', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.stubGlobal('window', {});
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('are sent in their order, and dropped after a refusal', async () => {
        const { connectMeasure, measure } = await import('~/lib/measure');
        measure({ name: Name.CouponApplied });
        measure({ name: Name.SelectPickupSlot });
        connectMeasure(sendToDataLayer);
        expect(window.dataLayer).toEqual([
            { event: 'coupon_applied' },
            { event: 'select_pickup_slot' },
        ]);
        connectMeasure(null);
        measure({ name: Name.Login });
        connectMeasure(sendToDataLayer);
        expect(window.dataLayer).toHaveLength(2);
    });
});
