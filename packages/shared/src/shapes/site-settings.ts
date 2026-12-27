import * as z from 'zod';

import {
    DepositMode,
    PayMethod,
    PointsExpiry,
    PointsMaximum,
    PointsRounding,
    WayToPay,
} from '../values/order.ts';
import { Cents, Day, Id, Moment, Pieces } from './basics.ts';
import { Photo } from './catalogue.ts';
import { DayHours } from './pickup.ts';

export const SocialIcon = {
    Facebook: 'facebook',
    Instagram: 'instagram',
    LinkedIn: 'linkedin',
    Map: 'map',
    Pinterest: 'pinterest',
    Reddit: 'reddit',
    Snapchat: 'snapchat',
    Telegram: 'telegram',
    TikTok: 'tiktok',
    Tripadvisor: 'tripadvisor',
    Twitter: 'twitter',
    Vimeo: 'vimeo',
    WhatsApp: 'whatsapp',
    X: 'x',
    YouTube: 'youtube',
} as const;
export type SocialIcon = (typeof SocialIcon)[keyof typeof SocialIcon];

export const PriceRange = {
    Low: '€',
    Middle: '€€',
    High: '€€€',
    Highest: '€€€€',
} as const;
export type PriceRange = (typeof PriceRange)[keyof typeof PriceRange];

export const AcceptedPayment = {
    Cash: 'Cash',
    Ideal: 'iDEAL',
    Bancontact: 'Bancontact',
    ApplePay: 'Apple Pay',
    PayPal: 'PayPal',
    CreditCard: 'Credit Card',
    DebitCard: 'Debit Card',
} as const;
export type AcceptedPayment =
    (typeof AcceptedPayment)[keyof typeof AcceptedPayment];

export const CompanyForSite = z.object({
    legalName: z.string(),
    logo: Photo.nullable(),
    phone: z.string(),
    email: z.string(),
    kvk: z.string(),
    vat: z.string(),
    address: z.object({
        street: z.string(),
        postcode: z.string(),
        city: z.string(),
        locality: z.string(),
        latitude: z.number().min(-90).max(90).nullable(),
        longitude: z.number().min(-180).max(180).nullable(),
    }),
    socials: z.array(
        z.object({
            url: z.string(),
            name: z.string(),
            icon: z.enum(SocialIcon).nullable(),
        }),
    ),
});
export type CompanyForSite = z.infer<typeof CompanyForSite>;

export const HoursForSite = z.object({
    groups: z.array(
        z.object({
            name: z.string(),
            isPickup: z.boolean(),
            days: z.array(
                DayHours.omit({ weekday: true }).extend({
                    day: DayHours.shape.weekday,
                }),
            ),
        }),
    ),
});
export type HoursForSite = z.infer<typeof HoursForSite>;

export const RestaurantForSite = z.object({
    photo: Photo.nullable(),
    alternateNames: z.array(z.string()),
    cuisines: z.array(z.string()),
    priceRange: z.enum(PriceRange).nullable(),
    paymentAccepted: z.array(z.enum(AcceptedPayment)),
    areaServed: z.string(),
    acceptsReservations: z.boolean(),
    deliveryUrl: z.string(),
});
export type RestaurantForSite = z.infer<typeof RestaurantForSite>;

export const PickupForSite = z.object({
    slotMinutes: z.int().min(5).max(240).multipleOf(5),
    ordersPerSlot: z.int().min(1).max(50),
    leadMinutes: z.int().nonnegative(),
    holdMinutes: z.int().min(5).max(1440),
    daysAhead: z.int().min(1).max(30),
});
export type PickupForSite = z.infer<typeof PickupForSite>;

export const PointsForSite = z.object({
    enabled: z.boolean(),
    earnRate: z.number().nonnegative(),
    rounding: z.enum(PointsRounding),
    pointValueHundredths: z.int().nonnegative(),
    minimumPoints: z.int().nonnegative(),
    maximumKind: z.enum(PointsMaximum),
    maximumValue: z.number().nonnegative(),
    expiry: z.enum(PointsExpiry),
    expiryDays: z.int().positive(),
    reverseOnCancel: z.boolean(),
});
export type PointsForSite = z.infer<typeof PointsForSite>;

export const OrderingForSite = z.object({
    enabled: z.boolean(),
    reopensAt: Moment.nullable(),
    maxItems: Pieces,
    maxWeightKg: Pieces,
    maxPerDish: Pieces,
    waysToPay: z.array(z.enum(WayToPay)),
    payMethods: z.array(z.enum(PayMethod)),
    depositMode: z.enum(DepositMode),
    showPickupNote: z.boolean(),
    showSavedAddresses: z.boolean(),
    withdrawalEnabled: z.boolean(),
    cartDays: z.int().positive(),
    cartDaysAccount: z.int().positive(),
});
export type OrderingForSite = z.infer<typeof OrderingForSite>;

export const ConfirmationWays = z.object({
    confirmsByMail: z.boolean(),
    confirmsBySms: z.boolean(),
});
export type ConfirmationWays = z.infer<typeof ConfirmationWays>;

const share = z.number().min(0).max(1);

export const SiteSettings = z.object({
    company: CompanyForSite,
    hours: HoursForSite,
    restaurant: RestaurantForSite,
    pickup: PickupForSite,
    points: PointsForSite,
    ordering: OrderingForSite,
    welcome: z.discriminatedUnion('enabled', [
        z.object({ enabled: z.literal(false) }),
        z.object({
            enabled: z.literal(true),
            code: z.string(),
            minimumCents: Cents.nullable(),
            percentHundredths: z.int().min(0).max(10_000).nullable(),
            amountCents: Cents.nullable(),
            endsOn: Day.nullable(),
        }),
    ]),
    reviews: z.object({ googleUrl: z.string() }),
    newsletter: z.object({ enabled: z.boolean() }),
    messages: ConfirmationWays.extend({ stockAlertConfirm: z.boolean() }),
    google: z.object({
        tagManagerId: z.string(),
        measurementId: z.string(),
        customerClientId: z.string(),
        merchantAccountId: z.string(),
    }),
    search: z.object({
        enabled: z.boolean(),
        appId: z.string(),
        searchKey: z.string(),
        listName: Id.nullable(),
    }),
    errors: z.object({
        browserDsn: z.string(),
        browserTraces: share,
        sessionReplays: share,
        errorReplays: share,
        environment: z.string(),
    }),
    keys: z.object({
        googleMapsKey: z.string(),
        googleMapsPlaceId: z.string(),
        googleMapsPlaceName: z.string(),
        mollieProfileId: z.string(),
        mollieTestMode: z.boolean(),
    }),
    services: z.object({ addressSearch: z.boolean(), sms: z.boolean() }),
});
export type SiteSettings = z.infer<typeof SiteSettings>;
