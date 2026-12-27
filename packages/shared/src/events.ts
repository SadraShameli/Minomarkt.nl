import * as z from 'zod';

import { Id } from './shapes/basics.ts';
import { TermKind } from './values/catalogue.ts';
import { SettingGroup } from './values/staff-actions.ts';

export const ShopEvent = {
    OrderReceived: 'shop.order.received',
    OrderWaiting: 'shop.order.waiting',
    OrderChanged: 'shop.order.changed',
    OrderPickedUp: 'shop.order.picked_up',
    OrderEnded: 'shop.order.ended',
    RefundChanged: 'shop.refund.changed',
    MollieMessage: 'shop.mollie.message',
    DishChanged: 'shop.dish.changed',
    AddressChanged: 'shop.address.changed',
    SettingsChanged: 'shop.settings.changed',
    RequestReceived: 'shop.request.received',
    ReviewReceived: 'shop.review.received',
    PrivacyConfirmed: 'shop.privacy.confirmed',
    MessageQueued: 'shop.message.queued',
    TelegramUpdate: 'shop.telegram.update',
} as const;

export type ShopEvent = (typeof ShopEvent)[keyof typeof ShopEvent];

const OrderContent = z.object({ orderId: Id });

export const SHOP_EVENT_CONTENT = {
    [ShopEvent.OrderReceived]: OrderContent,
    [ShopEvent.OrderWaiting]: OrderContent,
    [ShopEvent.OrderChanged]: OrderContent,
    [ShopEvent.OrderPickedUp]: OrderContent,
    [ShopEvent.OrderEnded]: OrderContent,
    [ShopEvent.RefundChanged]: z.object({ orderId: Id, refundId: Id }),
    [ShopEvent.MollieMessage]: z.object({ messageId: Id }),
    [ShopEvent.DishChanged]: z.object({
        dishIds: z.array(Id),
        packageIds: z.array(Id),
        categoryIds: z.array(Id),
    }),
    [ShopEvent.AddressChanged]: z.object({
        kind: z.enum(TermKind),
        id: Id,
        oldAddress: z.string(),
        newAddress: z.string(),
    }),
    [ShopEvent.SettingsChanged]: z.object({
        group: z.enum(SettingGroup),
        fields: z.array(z.string()),
    }),
    [ShopEvent.RequestReceived]: z.object({ requestId: Id }),
    [ShopEvent.ReviewReceived]: z.object({ reviewId: Id }),
    [ShopEvent.PrivacyConfirmed]: z.object({ requestId: Id }),
    [ShopEvent.MessageQueued]: z.object({ messageId: Id }),
    [ShopEvent.TelegramUpdate]: z.object({ updateId: Id }),
} as const satisfies Readonly<Record<ShopEvent, z.ZodObject>>;

export type ShopEventContent<Event extends ShopEvent> = z.infer<
    (typeof SHOP_EVENT_CONTENT)[Event]
>;
