import * as z from 'zod';

import {
    BrowserEventName,
    DeliveryPlace,
    DeviceType,
    FilterName,
    ListName,
    LONGEST_ORIGIN_DETAIL,
    NavigationType,
    PageType,
    PaymentType,
    RejectReason,
    VitalRating,
    WebVital,
} from '../values/measuring.ts';
import { OrderSource } from '../values/order.ts';
import { MeasuringChoice } from '../values/people.ts';
import { FormKind } from '../values/requests.ts';
import { AlgoliaClick } from './algolia-click.ts';
import { Id, Pieces, SignedCents } from './basics.ts';

export const OrderOrigin = z.object({
    source: z.enum(OrderSource),
    detail: z.string().max(LONGEST_ORIGIN_DETAIL),
});
export type OrderOrigin = z.infer<typeof OrderOrigin>;

export const OrderMeasuring = z.discriminatedUnion('statistics', [
    z.object({
        statistics: z.literal(MeasuringChoice.Yes),
        marketing: z.boolean(),
        clientId: z.string().max(100).nullable(),
        sessionId: z.string().max(100).nullable(),
        algoliaToken: z.string().max(200).nullable(),
        algoliaClicks: z.array(AlgoliaClick).max(20),
    }),
    z.object({
        statistics: z.literal(MeasuringChoice.NotChosen),
        marketing: z.boolean(),
        clientId: z.string().max(100).nullable(),
        sessionId: z.string().max(100).nullable(),
    }),
    z.object({
        statistics: z.literal(MeasuringChoice.Refused),
        marketing: z.boolean(),
    }),
]);
export type OrderMeasuring = z.infer<typeof OrderMeasuring>;

export const MeasuredItem = z.object({
    googleId: Id,
    name: z.string(),
    priceCents: SignedCents,
    quantity: Pieces,
});
export type MeasuredItem = z.infer<typeof MeasuredItem>;

const listedItem = MeasuredItem.extend({ index: z.int().positive() });
const listName = z.enum(ListName);
const valueCents = SignedCents;
const oneItem = z.array(MeasuredItem).length(1);
const someItems = z.array(MeasuredItem).min(1);
const formDetails = {
    form: z.enum(FormKind),
    formName: z.string(),
};

export const BrowserEvent = z.discriminatedUnion('name', [
    z.object({
        name: z.literal(BrowserEventName.ViewItemList),
        listName,
        items: z.array(listedItem).min(1),
    }),
    z.object({
        name: z.literal(BrowserEventName.SelectItem),
        listName,
        items: z.array(listedItem).length(1),
    }),
    z.object({
        name: z.literal(BrowserEventName.ViewItem),
        valueCents,
        items: oneItem,
    }),
    z.object({
        name: z.literal(BrowserEventName.AddToCart),
        valueCents,
        items: someItems,
    }),
    z.object({
        name: z.literal(BrowserEventName.RemoveFromCart),
        valueCents,
        items: someItems,
    }),
    z.object({
        name: z.literal(BrowserEventName.ViewCart),
        valueCents,
        items: someItems,
    }),
    z.object({
        name: z.literal(BrowserEventName.BeginCheckout),
        valueCents,
        items: someItems,
    }),
    z.object({
        name: z.literal(BrowserEventName.AddPaymentInfo),
        valueCents,
        items: someItems,
        paymentType: z.enum(PaymentType),
    }),
    z.object({
        name: z.literal(BrowserEventName.CheckoutRejected),
        reason: z.enum(RejectReason),
    }),
    z.object({ name: z.literal(BrowserEventName.SelectPickupSlot) }),
    z.object({ name: z.literal(BrowserEventName.CouponApplied) }),
    z.object({ name: z.literal(BrowserEventName.CouponRejected) }),
    z.object({
        name: z.literal(BrowserEventName.AddToWishlist),
        valueCents,
        items: oneItem,
    }),
    z.object({
        name: z.literal(BrowserEventName.RemoveFromWishlist),
        valueCents,
        items: oneItem,
    }),
    z.object({
        name: z.literal(BrowserEventName.FilterMenu),
        filterName: z.enum(FilterName),
        filterValue: z.string().min(1),
    }),
    z.object({
        name: z.literal(BrowserEventName.Search),
        searchTerm: z.string().min(2),
    }),
    z.object({ name: z.literal(BrowserEventName.Login) }),
    z.object({ name: z.literal(BrowserEventName.SignUp) }),
    z.object({ name: z.literal(BrowserEventName.ReviewSubmit) }),
    z.object({
        name: z.literal(BrowserEventName.GenerateLead),
        ...formDetails,
    }),
    z.object({ name: z.literal(BrowserEventName.FormError), ...formDetails }),
    z.object({
        name: z.literal(BrowserEventName.DeliveryClick),
        placement: z.enum(DeliveryPlace),
    }),
    z.object({
        name: z.literal(BrowserEventName.WebVital),
        metricName: z.enum(WebVital),
        metricId: z.string(),
        metricDelta: z.number(),
        metricValue: z.number(),
        metricRating: z.enum(VitalRating),
        navigationType: z.enum(NavigationType),
        pageType: z.enum(PageType),
        deviceType: z.enum(DeviceType),
    }),
]);
export type BrowserEvent = z.infer<typeof BrowserEvent>;
