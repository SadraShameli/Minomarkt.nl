import { ShopProblem } from '@minomarkt/shared/problems';
import {
    ActionKey,
    ClockTime,
    Day,
    Id,
    LONGEST_EMAIL,
    LONGEST_NAME,
    Moment,
    SignedCents,
} from '@minomarkt/shared/shapes/basics';
import {
    CartAnswer,
    type CartView,
    ReopenedCart,
} from '@minomarkt/shared/shapes/cart';
import { Term } from '@minomarkt/shared/shapes/choices';
import { OrderAgain, OrderView } from '@minomarkt/shared/shapes/order';
import { ChosenTime, PickupDay } from '@minomarkt/shared/shapes/pickup';
import { PointsKind } from '@minomarkt/shared/values/order';
import {
    LinkKind,
    PrivacyKind,
    RefusalKind,
} from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';
import * as z from 'zod';

const LONGEST_PASSWORD = 4096;
const MOST_LAST_ORDERS = 3;

export const AccountPlace = {
    Dashboard: 'dashboard',
    Checkout: 'checkout',
    Addresses: 'adressen',
    Preferences: 'voorkeuren',
    Details: 'gegevens',
} as const;
export type AccountPlace = (typeof AccountPlace)[keyof typeof AccountPlace];

export const GooglePurpose = {
    SignIn: 'sign_in',
    Connect: 'connect',
} as const;
export type GooglePurpose = (typeof GooglePurpose)[keyof typeof GooglePurpose];

export const EmailUndoResult = {
    PutBack: 'put_back',
    Cancelled: 'cancelled',
    ByHand: 'by_hand',
} as const;
export type EmailUndoResult =
    (typeof EmailUndoResult)[keyof typeof EmailUndoResult];

export const OwnOrderKind = {
    Open: 'open',
    PickedUp: 'picked_up',
    NotPickedUp: 'not_picked_up',
    Cancelled: 'cancelled',
} as const;
export type OwnOrderKind = (typeof OwnOrderKind)[keyof typeof OwnOrderKind];

export const NewsletterChange = {
    On: 'on',
    Invited: 'invited',
    Busy: 'busy',
    Failed: 'failed',
} as const;
export type NewsletterChange =
    (typeof NewsletterChange)[keyof typeof NewsletterChange];

export const AllergenConsent = {
    None: 'none',
    Given: 'given',
    ToAsk: 'to_ask',
} as const;
export type AllergenConsent =
    (typeof AllergenConsent)[keyof typeof AllergenConsent];

export const FoundKind = { Dish: 'dish', Package: 'package' } as const;
export type FoundKind = (typeof FoundKind)[keyof typeof FoundKind];

export const MEASURING_REFUSAL = 'measuring';

const count = z.int().nonnegative();
const email = z.string().trim().max(LONGEST_EMAIL).pipe(z.email());
const password = z.string().min(1).max(LONGEST_PASSWORD);
const name = z.string().trim().max(LONGEST_NAME);
const medusaText = z.string().nullable();

export type Refusal = ShopProblem & { readonly cart?: CartView };

export function isProblem<Result extends object>(
    answer: Refusal | Result,
): answer is Refusal {
    return 'code' in answer && 'values' in answer;
}

export const Received = z.object({ received: z.literal(true) });
export type Received = z.infer<typeof Received>;

export const CodeInput = z.object({ code: z.string().min(1).max(500) });
export type CodeInput = z.infer<typeof CodeInput>;

export const ActionInput = z.object({ key: ActionKey });
export type ActionInput = z.infer<typeof ActionInput>;

export const OrderPassState = z.discriminatedUnion('works', [
    z.object({ works: z.literal(true), until: Moment }),
    z.object({ works: z.literal(false) }),
]);
export type OrderPassState = z.infer<typeof OrderPassState>;

export const PickupForCart = z.object({
    days: z.array(PickupDay),
    held: ChosenTime.nullable(),
    start: ChosenTime.nullable(),
    problem: ShopProblem.nullable(),
});
export type PickupForCart = z.infer<typeof PickupForCart>;

export const ChangedOrder = z.union([ReopenedCart, OrderView]);
export type ChangedOrder = z.infer<typeof ChangedOrder>;

export const OrderAgainInput = ActionInput.extend({
    cartId: Id.nullable(),
    fromLink: z.boolean(),
});
export type OrderAgainInput = z.infer<typeof OrderAgainInput>;

export const OrderedAgain = CartAnswer.extend({ again: OrderAgain });
export type OrderedAgain = z.infer<typeof OrderedAgain>;

export const SearchQuestion = z.object({
    word: z.string().trim().min(1).max(100),
    kind: z.enum(FoundKind).nullable(),
});
export type SearchQuestion = z.infer<typeof SearchQuestion>;

export const SearchFound = z.object({
    dishIds: z.array(Id),
    packageIds: z.array(Id),
});
export type SearchFound = z.infer<typeof SearchFound>;

export const SearchWordInput = z.object({
    word: z.string().trim().min(1).max(100),
    results: count,
});
export type SearchWordInput = z.infer<typeof SearchWordInput>;

export const StockAlertInput = z.object({ dishId: Id, email });
export type StockAlertInput = z.infer<typeof StockAlertInput>;

export const Session = z.object({
    token: z.string().min(1),
    keepUntil: Moment.nullable(),
});
export type Session = z.infer<typeof Session>;

export const SignedIn = Session.extend({ newAccount: z.boolean() });
export type SignedIn = z.infer<typeof SignedIn>;

export const PasswordSignInInput = z.object({
    email,
    password,
    staySignedIn: z.boolean(),
});
export type PasswordSignInInput = z.infer<typeof PasswordSignInInput>;

export const SignInLinkInput = z.object({
    email,
    returnTo: z.enum(AccountPlace),
});
export type SignInLinkInput = z.infer<typeof SignInLinkInput>;

export const LinkView = z.object({
    kind: z.enum(LinkKind),
    email: z.string().nullable(),
    newAccount: z.boolean(),
    privacyKind: z.enum(PrivacyKind).nullable(),
});
export type LinkView = z.infer<typeof LinkView>;

export const SignedInByLink = SignedIn.extend({
    returnTo: z.enum(AccountPlace),
});
export type SignedInByLink = z.infer<typeof SignedInByLink>;

export const GoogleStartInput = z.object({
    purpose: z.enum(GooglePurpose),
    returnTo: z.enum(AccountPlace),
});
export type GoogleStartInput = z.infer<typeof GoogleStartInput>;

export const GoogleStart = z.object({
    address: z.url({ protocol: /^https$/ }),
    state: z.string().min(1),
});
export type GoogleStart = z.infer<typeof GoogleStart>;

export const GoogleFinishInput = CodeInput.extend({
    state: z.string().min(1).max(500),
});
export type GoogleFinishInput = z.infer<typeof GoogleFinishInput>;

export const GoogleFinished = z.discriminatedUnion('purpose', [
    SignedInByLink.extend({ purpose: z.literal(GooglePurpose.SignIn) }),
    z.object({
        purpose: z.literal(GooglePurpose.Connect),
        returnTo: z.enum(AccountPlace),
    }),
]);
export type GoogleFinished = z.infer<typeof GoogleFinished>;

export const PasswordLinkInput = z.object({ email });
export type PasswordLinkInput = z.infer<typeof PasswordLinkInput>;

export const SetPasswordInput = CodeInput.extend({ password });
export type SetPasswordInput = z.infer<typeof SetPasswordInput>;

export const ChangePasswordInput = z.object({
    currentPassword: password,
    password,
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordInput>;

export const EmailChangeInput = z.object({
    email,
    currentPassword: password.nullable(),
});
export type EmailChangeInput = z.infer<typeof EmailChangeInput>;

export const EmailUndone = z.object({
    result: z.enum(EmailUndoResult),
    passwordCode: z.string().min(1).nullable(),
});
export type EmailUndone = z.infer<typeof EmailUndone>;

export const MessageChoices = z.object({
    newsletter: z.boolean(),
    reminder: z.boolean(),
    reviewRequest: z.boolean(),
});
export type MessageChoices = z.infer<typeof MessageChoices>;

export const Account = z.object({
    customerId: Id,
    email: z.string(),
    emailConfirmed: z.boolean(),
    firstName: z.string(),
    lastName: z.string(),
    phone: z.string(),
    displayName: z.string(),
    hasPassword: z.boolean(),
    googleConnected: z.boolean(),
    nextOrder: OrderView.nullable(),
    lastOrders: z.array(OrderView).max(MOST_LAST_ORDERS),
    ordersToClaim: count.nullable(),
    points: z.object({ balance: z.int(), pending: z.int() }).nullable(),
    messages: MessageChoices,
    pickupTime: ClockTime.nullable(),
    pickupTimes: z.array(ClockTime),
});
export type Account = z.infer<typeof Account>;

export const DetailsInput = z.object({
    firstName: name,
    lastName: name,
    displayName: name,
});
export type DetailsInput = z.infer<typeof DetailsInput>;

export const OwnOrdersQuestion = z.object({
    search: z.string().trim().max(100),
    kind: z.enum(OwnOrderKind).nullable(),
    page: z.int().positive(),
});
export type OwnOrdersQuestion = z.infer<typeof OwnOrdersQuestion>;

export const OwnOrders = z.object({
    orders: z.array(OrderView),
    total: count,
    perKind: z.record(z.enum(OwnOrderKind), count),
});
export type OwnOrders = z.infer<typeof OwnOrders>;

export const PointsQuestion = z.object({
    kind: z.enum([PointsKind.Earned, PointsKind.Redeemed]).nullable(),
    page: z.int().positive(),
});
export type PointsQuestion = z.infer<typeof PointsQuestion>;

export const OwnPoints = z.object({
    balance: z.int(),
    pending: z.int(),
    nextExpiry: z.object({ day: Day, points: z.int().positive() }).nullable(),
    entries: z.array(
        z.object({
            id: Id,
            kind: z.enum(PointsKind),
            pending: z.boolean(),
            points: z.int(),
            valueCents: SignedCents,
            balance: z.int().nullable(),
            orderNumber: z.string().nullable(),
            at: Moment,
        }),
    ),
    total: count,
});
export type OwnPoints = z.infer<typeof OwnPoints>;

export const SavedMessages = z.object({
    messages: MessageChoices,
    newsletterChange: z.enum(NewsletterChange).nullable(),
});
export type SavedMessages = z.infer<typeof SavedMessages>;

export const PreferredTime = z.object({ time: ClockTime.nullable() });
export type PreferredTime = z.infer<typeof PreferredTime>;

export const ClaimedOrders = z.discriminatedUnion('linkSent', [
    z.object({ linkSent: z.literal(true) }),
    z.object({
        linkSent: z.literal(false),
        orders: count,
        points: count,
        pendingPoints: count,
    }),
]);
export type ClaimedOrders = z.infer<typeof ClaimedOrders>;

export const SavedDishes = z.object({ dishIds: z.array(Id) });
export type SavedDishes = z.infer<typeof SavedDishes>;

export const SaveDishInput = z.object({
    dishId: Id,
    saved: z.boolean(),
    position: count.nullable(),
});
export type SaveDishInput = z.infer<typeof SaveDishInput>;

export const OwnAllergens = z.object({
    allergens: z.array(Term),
    consent: z.enum(AllergenConsent),
});
export type OwnAllergens = z.infer<typeof OwnAllergens>;

export const SaveAllergensInput = z.discriminatedUnion('consent', [
    z.object({
        consent: z.literal(true),
        consentText: z.string().trim().min(1).max(2000),
        allergenIds: z.array(Id).max(100),
    }),
    z.object({ consent: z.literal(false) }),
]);
export type SaveAllergensInput = z.infer<typeof SaveAllergensInput>;

export const PostcodeQuestion = z.object({
    postcode: z.string().trim().max(20),
    number: z.string().trim().max(20),
    addition: z.string().trim().max(20),
});
export type PostcodeQuestion = z.infer<typeof PostcodeQuestion>;

export const FoundAddress = z.object({
    street: z.string(),
    city: z.string(),
});
export type FoundAddress = z.infer<typeof FoundAddress>;

export const PrivacyInput = z.object({ kind: z.enum(PrivacyKind) });
export type PrivacyInput = z.infer<typeof PrivacyInput>;

export const PrivacyAsked = z.object({
    kind: z.enum(PrivacyKind),
    waitsForOrders: z.boolean(),
});
export type PrivacyAsked = z.infer<typeof PrivacyAsked>;

export const SpamChallenge = z.object({
    parameters: z.object({
        algorithm: z.string(),
        nonce: z.string(),
        salt: z.string(),
        cost: z.number(),
        keyLength: z.number(),
        keyPrefix: z.string(),
        keySignature: z.string().optional(),
        memoryCost: z.number().optional(),
        parallelism: z.number().optional(),
        expiresAt: z.number().optional(),
        data: z
            .record(
                z.string(),
                z.union([z.string(), z.number(), z.boolean(), z.null()]),
            )
            .optional(),
    }),
    signature: z.string(),
});
export type SpamChallenge = z.infer<typeof SpamChallenge>;

export const NewsletterAnswer = z.object({ state: z.enum(SignupState) });
export type NewsletterAnswer = z.infer<typeof NewsletterAnswer>;

export const RefusalInput = z.discriminatedUnion('kind', [
    z.object({
        kind: z.enum([RefusalKind.Review, RefusalKind.Reminder]),
        key: z.string().min(1).max(500),
    }),
    z.object({
        kind: z.literal(MEASURING_REFUSAL),
        clientId: z.string().min(1).max(100),
    }),
]);
export type RefusalInput = z.infer<typeof RefusalInput>;

export const MedusaAddress = z.object({
    id: Id,
    address_name: medusaText,
    first_name: medusaText,
    last_name: medusaText,
    company: medusaText,
    address_1: medusaText,
    address_2: medusaText,
    postal_code: medusaText,
    city: medusaText,
    country_code: medusaText,
    phone: medusaText,
    is_default_shipping: z.boolean(),
});
export type MedusaAddress = z.infer<typeof MedusaAddress>;

export const MedusaCustomer = z.object({
    id: Id,
    email: medusaText,
    first_name: medusaText,
    last_name: medusaText,
    phone: medusaText,
    addresses: z.array(MedusaAddress),
});
export type MedusaCustomer = z.infer<typeof MedusaCustomer>;

export const CustomerAnswer = z.object({ customer: MedusaCustomer });
export type CustomerAnswer = z.infer<typeof CustomerAnswer>;

export const AddressesAnswer = z.object({
    addresses: z.array(MedusaAddress),
});
export type AddressesAnswer = z.infer<typeof AddressesAnswer>;

export const RemovedAddress = z.object({
    id: Id,
    deleted: z.literal(true),
});
export type RemovedAddress = z.infer<typeof RemovedAddress>;

export const CustomerInput = z
    .object({ first_name: name, last_name: name, phone: name })
    .partial();
export type CustomerInput = z.infer<typeof CustomerInput>;

export const AddressInput = z
    .object({
        address_name: name,
        first_name: name,
        last_name: name,
        company: name,
        address_1: name,
        address_2: name,
        postal_code: name,
        city: name,
        country_code: z.literal('nl'),
        phone: name,
        is_default_shipping: z.boolean(),
    })
    .partial();
export type AddressInput = z.infer<typeof AddressInput>;
