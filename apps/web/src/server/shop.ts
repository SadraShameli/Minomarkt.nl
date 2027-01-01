import 'server-only';

import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    Account,
    AccountOverview,
    ClaimedOrders,
    type DetailsInput,
    type MessageChoices,
    OrderedBefore,
    OwnOrders,
    type OwnOrdersQuestion,
    OwnPoints,
    type PointsQuestion,
    PreferredTime,
    SavedMessages,
} from '@minomarkt/shared/shapes/account';
import {
    AddressesAnswer,
    AddressIdsAnswer,
    type AddressInput,
    CustomerAnswer,
    CustomerWithAddresses,
    FoundAddress,
    MedusaAddress,
    MedusaCustomer,
    type PostcodeQuestion,
    RemovedAddress,
} from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type ActionInput,
    type CodeInput,
    type Id,
    Received,
} from '@minomarkt/shared/shapes/basics';
import {
    type AddCouponInput,
    type AddDishInput,
    type AddPackageInput,
    CartAnswer,
    CartView,
    type ChangeLineInput,
    type ChangePackageInput,
    type RemoveCouponInput,
    type SetDetailsInput,
    type SetPointsInput,
} from '@minomarkt/shared/shapes/cart';
import {
    DishReviews,
    ItemsNow,
    Menu,
    MenuNow,
} from '@minomarkt/shared/shapes/catalogue';
import {
    ChangedOrder,
    CheckoutCart,
    type OrderAgainInput,
    OrderedAgain,
    OrderPassState,
    type ReopenCartInput,
    ReviewQuestion,
} from '@minomarkt/shared/shapes/checkout';
import {
    type ContentCodeInput,
    ContentHandle,
    ContentPerson,
} from '@minomarkt/shared/shapes/content-staff';
import { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import {
    type ChangeWayOfPayingInput,
    OrderView,
    PlacedOrder,
    type PlaceOrderInput,
    type RetryPaymentInput,
} from '@minomarkt/shared/shapes/order';
import {
    OwnAllergens,
    type SaveAllergensInput,
    SavedDishes,
    type SaveDishInput,
    SignedInVisitor,
    type StockAlertInput,
} from '@minomarkt/shared/shapes/own-dishes';
import type {
    CustomerReview,
    GuestReview,
} from '@minomarkt/shared/shapes/people';
import { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import {
    PrivacyAsked,
    type PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { RefusalInput } from '@minomarkt/shared/shapes/refusals';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import {
    SearchFound,
    type SearchQuestion,
    type SearchWordInput,
} from '@minomarkt/shared/shapes/search';
import {
    type ChangePasswordInput,
    EmailChanged,
    type EmailChangeInput,
    EmailUndone,
    GoogleFinished,
    type GoogleFinishInput,
    GoogleStart,
    type GoogleStartInput,
    LinkView,
    type PasswordLinkInput,
    type PasswordSignInInput,
    Session,
    type SetPasswordInput,
    SignedIn,
    SignedInByLink,
    type SignInLinkInput,
} from '@minomarkt/shared/shapes/sign-in';
import { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import type { FormKind } from '@minomarkt/shared/values/requests';
import { parse as parseDisposition } from 'content-disposition';
import { getLocale, getTranslations } from 'next-intl/server';
import { io } from 'next/cache';
import { cache } from 'react';
import * as z from 'zod';

import { environment, isBuilding } from '~/environment';
import { withLocalLinks } from '~/features/addresses/menu-places';
import type { OwnDataKind } from '~/lib/own-data-kind';
import { PAGE_PERSON } from '~/lib/page-person';
import { presentMoment } from '~/lib/present-moment';

import { CacheName } from './cache-names';
import { leavePageOutOfMemory } from './incomplete-page';
import { keep } from './keep';
import { nameCustomer } from './name-customer';
import { ownerOfPage } from './owner-of-page';
import { readSession } from './session';
import { readVisitorAddress } from './visitor-address';

const LONGEST_WAIT_MS = 10_000;
const LONGEST_WAIT_FOR_EVERYBODY_MS = 20_000;
export const LONGEST_WAIT_FOR_ORDER_MS = 45_000;
const LONGEST_WAIT_FOR_STAFF_MS = 3000;
const LONGEST_WAIT_FOR_REPORT_MS = 2000;
const RENEWED_AFTER_SECONDS = 60;
const MOST_REPORTED_ISSUES = 5;

const OWN = '/store/shop';
const CUSTOMER = '/store/customers/me';
const STATUS = `${OWN}/status`;

const NO_ADDRESS_PART = /^\.{0,2}$/;

const NOT_ALLOWED_STATUS: ReadonlySet<number> = new Set([401, 403]);

const PDF = ['application/pdf'] as const;
const ReceiptName = z
    .string()
    .max(180)
    .regex(/^minomarkt-[\p{L}\p{M}0-9-]+\.pdf$/u);

function fieldsOf({ shape }: z.ZodObject): string[] {
    return Object.entries(shape).flatMap(([name, field]) =>
        field instanceof z.ZodArray && field.element instanceof z.ZodObject
            ? fieldsOf(field.element).map((inner) => `${name}.${inner}`)
            : [name],
    );
}

const ONLY_ID = { fields: 'id' } as const;
const ADDRESS_FIELDS = { fields: fieldsOf(MedusaAddress).join(',') };
const CUSTOMER_FIELDS = { fields: fieldsOf(MedusaCustomer).join(',') };

const Method = { Delete: 'DELETE', Get: 'GET', Post: 'POST' } as const;
type Method = (typeof Method)[keyof typeof Method];

interface Question {
    readonly address: string;
    readonly body?: object;
    readonly headers?: Readonly<Record<string, string>>;
    readonly method?: Method;
    readonly parts?: Readonly<Record<string, string>>;
    readonly query?: Readonly<Record<string, number | string | null>>;
    readonly waitMs?: number;
}

interface Asking {
    readonly headers?: Readonly<Record<string, string>>;
}

export type ShopAnswer<Result> = Promise<Refusal | Result>;

type Sent<Input, Known extends PropertyKey = never> = Input extends unknown
    ? Omit<Input, 'actor' | 'channel' | Known>
    : never;

export interface OrderAccess {
    readonly key: string | null;
    readonly number: string;
}

const HeldCart = z.object({ cart: CartView });

const BUSY: Refusal = { code: ProblemCode.Busy, values: {} };
const NOT_ALLOWED: Refusal = { code: ProblemCode.NotAllowed, values: {} };
const NOT_FOUND: Refusal = { code: ProblemCode.NotFound, values: {} };

class Refused extends Error {
    public constructor(public readonly refusal: Refusal) {
        super(refusal.code);
        this.name = 'Refused';
    }
}

function isGone(error: unknown): boolean {
    return (
        error instanceof Refused && error.refusal.code === ProblemCode.NotFound
    );
}

function reasonOf(error: unknown): string {
    if (error instanceof z.ZodError) {
        return error.issues
            .slice(0, MOST_REPORTED_ISSUES)
            .map(({ code, path }) => `${path.join('.')}: ${code}`)
            .join(', ');
    }
    if (error instanceof Error) {
        return 'code' in error
            ? `${error.name} ${String(error.code)}`
            : error.name;
    }
    return 'unknown';
}

function report({ address, method }: Question, reason: string): void {
    captureError(
        new Error(
            `Medusa gave no good answer to ${method ?? Method.Get} ${address}: ${reason}`,
        ),
        { tag: 'shop' },
    );
}

function placeOf({ address, parts = {}, query = {} }: Question): URL | null {
    if (Object.values(parts).some((part) => NO_ADDRESS_PART.test(part))) {
        return null;
    }
    const path = address.replaceAll(/:(\w+)/g, (_, name: string) =>
        encodeURIComponent(parts[name] ?? ''),
    );
    const place = new URL(path, environment.MEDUSA_URL);
    for (const [name, value] of Object.entries(query)) {
        if (value !== null) {
            place.searchParams.set(name, String(value));
        }
    }
    return place;
}

async function readRefusal(
    question: Question,
    response: Response,
): Promise<Refusal> {
    const body: unknown = await response.json().catch(() => null);
    const problem = ShopProblem.safeParse(body);
    if (problem.success) {
        const held = HeldCart.safeParse(body);
        return held.success
            ? { ...problem.data, cart: held.data.cart }
            : problem.data;
    }
    if (response.status === 404) {
        return NOT_FOUND;
    }
    if (NOT_ALLOWED_STATUS.has(response.status)) {
        return NOT_ALLOWED;
    }
    report(question, `status ${response.status}`);
    return BUSY;
}

async function askMedusa<Result>(
    question: Question,
    { headers: ofVisitor }: Asking,
    read: (response: Response) => Promise<Result>,
): ShopAnswer<Result> {
    const {
        body,
        headers: own,
        method = Method.Get,
        waitMs = LONGEST_WAIT_MS,
    } = question;
    try {
        const place = placeOf(question);
        if (place === null) {
            return NOT_FOUND;
        }
        const response = await fetch(place, {
            cache: 'no-store',
            ...(body !== undefined && { body: JSON.stringify(body) }),
            headers: {
                ...ofVisitor,
                ...own,
                ...(body !== undefined && {
                    'content-type': 'application/json',
                }),
                'x-publishable-api-key': environment.MEDUSA_PUBLISHABLE_KEY,
                'x-site-key': environment.SITE_KEY,
            },
            method,
            redirect: 'error',
            signal: AbortSignal.timeout(waitMs),
        });
        const owner = response.headers.get(PAGE_PERSON);
        if (owner !== null) {
            await nameCustomer(owner);
        }
        return response.ok
            ? await read(response)
            : await readRefusal(question, response);
    } catch (error) {
        report(question, reasonOf(error));
        return BUSY;
    }
}

function readAs<Shape extends z.ZodType>(shape: Shape) {
    return async (response: Response): Promise<z.output<Shape>> =>
        shape.parse(await response.json());
}

function readFile(kinds: readonly string[]) {
    return async (response: Response): Promise<Blob> => {
        const [kind = ''] = (response.headers.get('content-type') ?? '').split(
            ';',
            1,
        );
        if (!kinds.includes(kind.trim().toLowerCase())) {
            throw new TypeError('Another kind of file');
        }
        return response.blob();
    };
}

async function askForEverybody<Shape extends z.ZodType<object>>(
    question: Question,
    shape: Shape,
    tags: string[],
): ShopAnswer<z.output<Shape>> {
    if (isBuilding()) {
        await io();
    }
    try {
        return await keep(
            {
                endsKeeping: isGone,
                isReported: true,
                name: ['shop', JSON.stringify(question)],
                seconds: RENEWED_AFTER_SECONDS,
                tags,
            },
            async () => {
                const answer = await askMedusa(
                    { waitMs: LONGEST_WAIT_FOR_EVERYBODY_MS, ...question },
                    {},
                    readAs(shape),
                );
                if (isProblem(answer)) {
                    throw new Refused(answer);
                }
                return answer;
            },
        );
    } catch (error) {
        if (!isGone(error)) {
            await leavePageOutOfMemory();
        }
        if (error instanceof Refused) {
            return error.refusal;
        }
        report(question, reasonOf(error));
        return BUSY;
    }
}

async function readAskingOfVisitor(): Promise<Asking> {
    const [visitor, token, locale] = await Promise.all([
        readVisitorAddress(),
        readSession(),
        getLocale(),
    ]);
    const owner = ownerOfPage();
    return {
        headers: {
            'x-medusa-locale': locale,
            ...(owner !== null && { [PAGE_PERSON]: owner }),
            ...(visitor !== null && { 'x-visitor-ip': visitor }),
            ...(token !== null && { authorization: `Bearer ${token}` }),
        },
    };
}

async function askForVisitor<Shape extends z.ZodType>(
    question: Question,
    shape: Shape,
): ShopAnswer<z.output<Shape>> {
    return askMedusa(question, await readAskingOfVisitor(), readAs(shape));
}

async function fileForVisitor(
    question: Question,
    kinds: readonly string[],
): ShopAnswer<Blob> {
    return askMedusa(question, await readAskingOfVisitor(), readFile(kinds));
}

function tell<Shape extends z.ZodType>(
    address: string,
    body: object,
    shape: Shape,
    parts: Readonly<Record<string, string>> = {},
): ShopAnswer<z.output<Shape>> {
    return askForVisitor({ address, body, method: Method.Post, parts }, shape);
}

function removeFromCart(
    address: string,
    body: object,
    parts: Readonly<Record<string, string>>,
): ShopAnswer<CartView> {
    return askForVisitor(
        {
            address: `${OWN}/cart/:id${address}`,
            body,
            method: Method.Delete,
            parts,
        },
        CartView,
    );
}

function askAboutStaff<Shape extends z.ZodType>(
    address: string,
    body: object,
    shape: Shape,
): ShopAnswer<z.output<Shape>> {
    return askMedusa(
        {
            address,
            body,
            method: Method.Post,
            waitMs: LONGEST_WAIT_FOR_STAFF_MS,
        },
        {},
        readAs(shape),
    );
}

export function exchangeContentCode(input: ContentCodeInput) {
    return askAboutStaff('/internal/staff/exchange', input, ContentHandle);
}

export function checkContentPerson(input: ContentHandle) {
    return askAboutStaff('/internal/staff/check', input, ContentPerson);
}

export const readMenu = cache(async (): ShopAnswer<Menu> => {
    const locale = await getLocale();
    const menu = await askForEverybody(
        { address: `${OWN}/menu`, query: { locale } },
        Menu,
        [CacheName.Menu],
    );
    return isProblem(menu) ? menu : withLocalLinks(menu, locale);
});

export const readMenuWithDraft = cache(
    async (previewCode: string): ShopAnswer<Menu> => {
        const locale = await getLocale();
        const menu = await askForVisitor(
            {
                address: `${OWN}/menu`,
                query: { code: previewCode, locale },
            },
            Menu,
        );
        return isProblem(menu) ? menu : withLocalLinks(menu, locale);
    },
);

async function withCentreInWords(
    settings: SiteSettings,
): Promise<SiteSettings> {
    const { company } = settings;
    const { address } = company;
    if (address.locality === '') {
        return settings;
    }
    const t = await getTranslations('common');
    const locality = t('shoppingCentre', { name: address.locality });
    return {
        ...settings,
        company: { ...company, address: { ...address, locality } },
    };
}

export const readSettings = cache(async (): ShopAnswer<SiteSettings> => {
    const settings = await askForEverybody(
        {
            address: `${OWN}/settings`,
            query: { locale: await getLocale() },
        },
        SiteSettings,
        [CacheName.Settings, CacheName.Hours],
    );
    return isProblem(settings) ? settings : withCentreInWords(settings);
});

export function readMenuNow(): ShopAnswer<MenuNow> {
    return askForVisitor({ address: `${OWN}/menu/now` }, MenuNow);
}

export function readItemsNow(ids: readonly Id[]): ShopAnswer<ItemsNow> {
    return askForVisitor(
        { address: `${OWN}/menu/now`, query: { ids: ids.join(',') } },
        ItemsNow,
    );
}

export function readDishReviews(dishId: Id): ShopAnswer<DishReviews> {
    return askForEverybody(
        { address: `${OWN}/reviews`, query: { dish: dishId } },
        DishReviews,
        [CacheName.Menu],
    );
}

export const readStatus = cache(async (): ShopAnswer<ShopStatus> => {
    const status = await askForEverybody({ address: STATUS }, ShopStatus, [
        CacheName.Settings,
        CacheName.Hours,
    ]);
    return isProblem(status)
        ? status
        : { ...status, now: new Date(presentMoment()).toISOString() };
});

export const readCurrentStatus = cache((orderPass: string | null) =>
    askForVisitor(
        {
            address: STATUS,
            headers: orderPass === null ? {} : { 'x-order-pass': orderPass },
        },
        ShopStatus,
    ),
);

export function searchShop({ kind, word }: SearchQuestion) {
    return askForVisitor(
        { address: `${OWN}/search`, query: { kind, word } },
        SearchFound,
    );
}

export function countSearchWord(input: SearchWordInput) {
    return tell(`${OWN}/search/words`, input, Received);
}

export function sendReview(
    input: (CustomerReview | GuestReview) & { readonly trap: string },
) {
    return tell(`${OWN}/reviews`, input, Received);
}

export function askStockAlert(input: StockAlertInput) {
    return tell(`${OWN}/stock-alerts`, input, Received);
}

export function confirmStockAlert(input: CodeInput) {
    return tell(`${OWN}/stock-alerts/confirm`, input, Received);
}

export function stopStockAlert(input: CodeInput) {
    return tell(`${OWN}/stock-alerts/stop`, input, Received);
}

export function reportCardFailure() {
    return tell(`${OWN}/card-failure`, {}, Received);
}

export function makeCart(input: ActionInput) {
    return tell(`${OWN}/cart`, input, CartAnswer);
}

export function readCart(id: Id) {
    return askForVisitor(
        { address: `${OWN}/cart/:id`, parts: { id } },
        CartView,
    );
}

export function readCheckoutCart(id: Id) {
    return askForVisitor(
        { address: `${OWN}/cart/:id/checkout`, parts: { id } },
        CheckoutCart,
    );
}

export function addDish(id: Id, input: Sent<AddDishInput, 'cartId'>) {
    return tell(`${OWN}/cart/:id/dishes`, input, CartView, { id });
}

export function changeLine(
    id: Id,
    line: Id,
    input: Sent<ChangeLineInput, 'cartId' | 'lineId'>,
) {
    return tell(`${OWN}/cart/:id/lines/:line`, input, CartView, { id, line });
}

export function removeLine(id: Id, line: Id, input: ActionInput) {
    return removeFromCart('/lines/:line', input, { id, line });
}

export function restoreLine(id: Id, removedKey: Id, input: ActionInput) {
    return tell(`${OWN}/cart/:id/lines/:line/restore`, input, CartView, {
        id,
        line: removedKey,
    });
}

export function addPackage(id: Id, input: Sent<AddPackageInput, 'cartId'>) {
    return tell(`${OWN}/cart/:id/packages`, input, CartView, { id });
}

export function changePackage(
    id: Id,
    packageKey: Id,
    input: Sent<ChangePackageInput, 'cartId' | 'packageKey'>,
) {
    return tell(`${OWN}/cart/:id/packages/:key`, input, CartView, {
        id,
        key: packageKey,
    });
}

export function removePackage(id: Id, packageKey: Id, input: ActionInput) {
    return removeFromCart('/packages/:key', input, { id, key: packageKey });
}

export function addCoupon(id: Id, input: Sent<AddCouponInput, 'cartId'>) {
    return tell(`${OWN}/cart/:id/coupon`, input, CartView, { id });
}

export function removeCoupon(id: Id, input: Sent<RemoveCouponInput, 'cartId'>) {
    return removeFromCart('/coupon', input, { id });
}

export function keepCartLonger(id: Id, input: ActionInput) {
    return tell(`${OWN}/cart/:id/visit`, input, CartView, { id });
}

export function rememberWelcome(id: Id, input: ActionInput) {
    return tell(`${OWN}/cart/:id/welcome`, input, CartView, { id });
}

export function setPoints(id: Id, input: Sent<SetPointsInput, 'cartId'>) {
    return tell(`${OWN}/cart/:id/points`, input, CartView, { id });
}

export function joinCarts(guestCartId: Id, input: ActionInput) {
    return tell(`${OWN}/cart/:id/join`, input, CartAnswer, {
        id: guestCartId,
    });
}

export function setDetails(id: Id, input: Sent<SetDetailsInput, 'cartId'>) {
    return tell(`${OWN}/cart/:id/details`, input, CartView, { id });
}

export function placeOrder(
    id: Id,
    input: Sent<PlaceOrderInput, 'cartId' | 'language' | 'overTheLimit'>,
) {
    return askForVisitor(
        {
            address: `${OWN}/cart/:id/place`,
            body: input,
            method: Method.Post,
            parts: { id },
            waitMs: LONGEST_WAIT_FOR_ORDER_MS,
        },
        PlacedOrder,
    );
}

export function checkOrderPass(input: CodeInput) {
    return tell('/internal/order-pass', input, OrderPassState);
}

function tellOrder<Shape extends z.ZodType>(
    address: string,
    { key, number }: OrderAccess,
    body: object,
    shape: Shape,
): ShopAnswer<z.output<Shape>> {
    return askForVisitor(
        {
            address: `${OWN}/orders/:id${address}`,
            body,
            method: Method.Post,
            parts: { id: number },
            query: { key },
            waitMs: LONGEST_WAIT_FOR_ORDER_MS,
        },
        shape,
    );
}

export function readOrder({ key, number }: OrderAccess) {
    return askForVisitor(
        {
            address: `${OWN}/orders/:id`,
            parts: { id: number },
            query: { key },
        },
        OrderView,
    );
}

export function retryPayment(
    order: OrderAccess,
    input: Sent<RetryPaymentInput, 'orderId'>,
) {
    return tellOrder('/pay', order, input, PlacedOrder);
}

export function changeWayOfPaying(
    order: OrderAccess,
    input: Sent<ChangeWayOfPayingInput, 'orderId'>,
) {
    return tellOrder('/way', order, input, PlacedOrder);
}

export function cancelOrder(order: OrderAccess, input: ActionInput) {
    return tellOrder('/cancel', order, input, OrderView);
}

export function reopenCart(order: OrderAccess, input: ReopenCartInput) {
    return tellOrder('/change', order, input, ChangedOrder);
}

export function settlePayment(order: OrderAccess, redirectFailed = false) {
    const body = redirectFailed ? { redirectFailed } : {};
    return tellOrder('/returned', order, body, OrderView);
}

export function askReviewQuestion(order: OrderAccess) {
    return tellOrder('/review-question', order, {}, ReviewQuestion);
}

export function orderAgain(order: OrderAccess, input: OrderAgainInput) {
    return tellOrder('/again', order, input, OrderedAgain);
}

export async function readReceipt(
    { key, number }: OrderAccess,
    documentId: Id | null,
) {
    return askMedusa(
        {
            address: `${OWN}/orders/:id/receipt`,
            parts: { id: number },
            query: { document: documentId, key },
            waitMs: LONGEST_WAIT_FOR_ORDER_MS,
        },
        await readAskingOfVisitor(),
        async (response) => {
            const header = response.headers.get('content-disposition');
            const { parameters } = parseDisposition(header ?? '');
            const name = ReceiptName.parse(parameters.filename);
            const content = await readFile(PDF)(response);
            return new File([content], name, { type: content.type });
        },
    );
}

export function signInWithPassword(input: PasswordSignInInput) {
    return tell(`${OWN}/account/sign-in`, input, SignedIn);
}

export function endCustomerSession() {
    return tell(`${OWN}/account/sign-out`, {}, Received);
}

export function askSignInLink(input: SignInLinkInput) {
    return tell(`${OWN}/account/link`, input, Received);
}

export function lookAtLink(input: CodeInput) {
    return tell(`${OWN}/account/link/look`, input, LinkView);
}

export function signInWithLink(input: CodeInput) {
    return tell(`${OWN}/account/link/use`, input, SignedInByLink);
}

export function startGoogle(input: GoogleStartInput) {
    return tell(`${OWN}/account/google/start`, input, GoogleStart);
}

export function finishGoogle(input: GoogleFinishInput) {
    return tell(`${OWN}/account/google/finish`, input, GoogleFinished);
}

export function disconnectGoogle() {
    return tell(`${OWN}/account/google/disconnect`, {}, Received);
}

export function askPasswordLink(input: PasswordLinkInput) {
    return tell(`${OWN}/account/password`, input, Received);
}

export function setPassword(input: SetPasswordInput) {
    return tell(`${OWN}/account/password/set`, input, Session);
}

export function changePassword(input: ChangePasswordInput) {
    return tell(`${OWN}/account/password/change`, input, Session);
}

export function askEmailChange(input: EmailChangeInput) {
    return tell(`${OWN}/account/email`, input, Received);
}

export function confirmEmailChange(input: CodeInput) {
    return tell(`${OWN}/account/email/confirm`, input, EmailChanged);
}

export function undoEmailChange(input: CodeInput) {
    return tell(`${OWN}/account/email/undo`, input, EmailUndone);
}

export async function readAccount(): ShopAnswer<Account> {
    const account = await askForVisitor({ address: `${OWN}/me` }, Account);
    if (!isProblem(account)) {
        await nameCustomer(account.customerId);
    }
    return account;
}

export function readAccountOverview() {
    return askForVisitor({ address: `${OWN}/me/overview` }, AccountOverview);
}

export function readOrderedBefore() {
    return askForVisitor(
        { address: `${OWN}/me/ordered-before` },
        OrderedBefore,
    );
}

export function saveDetails(input: DetailsInput) {
    return tell(`${OWN}/me`, input, Account);
}

export function readOwnOrders({ kind, page, search }: OwnOrdersQuestion) {
    return askForVisitor(
        { address: `${OWN}/me/orders`, query: { kind, page, search } },
        OwnOrders,
    );
}

export function readOwnPoints({ kind, page }: PointsQuestion) {
    return askForVisitor(
        { address: `${OWN}/me/points`, query: { kind, page } },
        OwnPoints,
    );
}

export function saveMessages(input: MessageChoices) {
    return tell(`${OWN}/me/messages`, input, SavedMessages);
}

export function savePickupTime(input: PreferredTime) {
    return tell(`${OWN}/me/pickup-time`, input, PreferredTime);
}

export function claimOrders(input: ActionInput) {
    return tell(`${OWN}/me/claim`, input, ClaimedOrders);
}

export function readSignedInVisitor() {
    return askForVisitor({ address: `${OWN}/me/visitor` }, SignedInVisitor);
}

export function readSavedDishes() {
    return askForVisitor({ address: `${OWN}/me/dishes` }, SavedDishes);
}

export function saveDish(input: SaveDishInput) {
    return tell(`${OWN}/me/dishes`, input, SavedDishes);
}

export function readOwnAllergens() {
    return askForVisitor({ address: `${OWN}/me/allergens` }, OwnAllergens);
}

export function saveAllergens(input: SaveAllergensInput) {
    return tell(`${OWN}/me/allergens`, input, OwnAllergens);
}

export function findAddress({ addition, number, postcode }: PostcodeQuestion) {
    return askForVisitor(
        {
            address: `${OWN}/postcode`,
            query: { addition, number, postcode },
        },
        FoundAddress,
    );
}

export function askPrivacy(input: PrivacyInput) {
    return tell(`${OWN}/privacy`, input, PrivacyAsked);
}

export function confirmPrivacy(input: CodeInput) {
    return tell(`${OWN}/privacy/confirm`, input, PrivacyAsked);
}

export function readPrivacyFile(input: CodeInput, kind: OwnDataKind) {
    return fileForVisitor(
        {
            address: `${OWN}/privacy/file`,
            body: input,
            headers: { accept: kind },
            method: Method.Post,
        },
        [kind],
    );
}

export function confirmMailbox(input: CodeInput) {
    return tell(`${OWN}/mailbox/confirm`, input, Received);
}

export function sendRequest(
    input: Exclude<RequestInput, { form: typeof FormKind.Newsletter }>,
) {
    return tell(`${OWN}/requests`, input, Received);
}

export function signUpForNewsletter(
    input: Extract<RequestInput, { form: typeof FormKind.Newsletter }>,
) {
    return tell(`${OWN}/newsletter`, input, NewsletterAnswer);
}

export function confirmNewsletter(input: CodeInput) {
    return tell(`${OWN}/newsletter/confirm`, input, NewsletterAnswer);
}

export function sendRefusal(input: RefusalInput) {
    return tell(`${OWN}/refusals`, input, Received);
}

async function nameOwner<Answer extends CustomerAnswer>(
    asking: ShopAnswer<Answer>,
): ShopAnswer<Answer> {
    const own = await asking;
    if (!isProblem(own)) {
        await nameCustomer(own.customer.id);
    }
    return own;
}

export function readCustomer() {
    return nameOwner(
        askForVisitor({ address: CUSTOMER, query: ONLY_ID }, CustomerAnswer),
    );
}

export function readCustomerWithAddresses() {
    return nameOwner(
        askForVisitor(
            { address: CUSTOMER, query: CUSTOMER_FIELDS },
            CustomerWithAddresses,
        ),
    );
}

export async function readCustomerId(): Promise<Id | null> {
    const token = await readSession();
    if (token === null) {
        return null;
    }
    const own = await askMedusa(
        {
            address: CUSTOMER,
            query: ONLY_ID,
            waitMs: LONGEST_WAIT_FOR_REPORT_MS,
        },
        { headers: { authorization: `Bearer ${token}` } },
        readAs(CustomerAnswer),
    );
    return isProblem(own) ? null : own.customer.id;
}

export function readAddresses() {
    return askForVisitor(
        { address: `${CUSTOMER}/addresses`, query: ADDRESS_FIELDS },
        AddressesAnswer,
    );
}

export function readAddressIds() {
    return askForVisitor(
        { address: `${CUSTOMER}/addresses`, query: ONLY_ID },
        AddressIdsAnswer,
    );
}

export function addAddress(input: AddressInput) {
    return askForVisitor(
        {
            address: `${CUSTOMER}/addresses`,
            body: input,
            method: Method.Post,
            query: ONLY_ID,
        },
        CustomerAnswer,
    );
}

export function changeAddress(id: Id, input: AddressInput) {
    return askForVisitor(
        {
            address: `${CUSTOMER}/addresses/:id`,
            body: input,
            method: Method.Post,
            parts: { id },
            query: ONLY_ID,
        },
        CustomerAnswer,
    );
}

export function removeAddress(id: Id) {
    return askForVisitor(
        {
            address: `${CUSTOMER}/addresses/:id`,
            method: Method.Delete,
            parts: { id },
            query: ONLY_ID,
        },
        RemovedAddress,
    );
}
