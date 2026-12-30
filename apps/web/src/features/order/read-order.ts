import 'server-only';

import { confirmationWay } from '@minomarkt/shared/confirmation-way';
import { timeOf } from '@minomarkt/shared/dates';
import { dateText, dayWithoutYearText } from '@minomarkt/shared/format';
import { localizedPath } from '@minomarkt/shared/locale-path';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type {
    ConfirmationWays,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { OrderState, PaymentState } from '@minomarkt/shared/values/order';
import { getTranslations } from 'next-intl/server';

import { phoneInGroups } from '~/components/page/contact-details';
import { environment } from '~/environment';
import type { AccountTexts } from '~/features/account/account-texts';
import { pickupDayTexts } from '~/features/account/dates';
import { pickupClockText, pickupText } from '~/lib/dutch';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { readSession } from '~/server/session';
import { readOrder, readSettings, settlePayment } from '~/server/shop';

import { followingOf } from './following';
import { isPackage } from './is-package';
import { type AskedOrder, privateAddress } from './order-address';
import { type OrderedDish, orderEntries, orderSums } from './order-contents';
import { OrderAction, OrderExtra, OrderRow } from './order-kinds';
import {
    orderState,
    type OrderStateView,
    type OrderWords,
} from './order-state';
import { readOrderWords } from './order-words';
import { readShopPages, type ShopPages } from './shop-pages';
import type { ShownOrder } from './shown-order';
import { usableButtons } from './usable-buttons';

const MILLISECONDS = 1000;

const NOT_SETTLED: ReadonlySet<PaymentState> = new Set([
    PaymentState.Creating,
    PaymentState.Open,
    PaymentState.Pending,
]);

const BELOW_THE_STEPS: ReadonlySet<OrderAction> = new Set([
    OrderAction.Again,
    OrderAction.Contact,
]);

const ALWAYS_BELOW: ReadonlySet<OrderAction> = new Set([OrderAction.Review]);

export async function readReturned(order: AskedOrder) {
    const view = await readOrder(order);
    if (
        isProblem(view) ||
        view.lastAttempt === null ||
        (!NOT_SETTLED.has(view.lastAttempt.state) &&
            !(
                view.lastAttempt.state === PaymentState.Paid &&
                (view.state === OrderState.WaitingForPayment ||
                    view.state === OrderState.PaymentExpired ||
                    view.openCents > 0)
            ))
    ) {
        return view;
    }
    const settled = await settlePayment(order);
    if (!isProblem(settled)) {
        return settled;
    }
    return readOrder(order);
}

function withLaterText(state: OrderStateView): OrderStateView {
    const { laterText } = state;
    const isLater =
        laterText !== null &&
        Date.now() - Date.parse(laterText.since) >=
            laterText.afterSeconds * MILLISECONDS;
    return isLater ? { ...state, text: laterText.text } : state;
}

function isBelow(action: OrderAction, hasSteps: boolean): boolean {
    return (
        ALWAYS_BELOW.has(action) || (hasSteps && BELOW_THE_STEPS.has(action))
    );
}

function spokenText(
    { extras, momentLabel, text, title }: OrderStateView,
    { pickup }: OrderView,
    { locale }: OrderWords,
): string {
    const change = extras.find(({ kind }) => kind === OrderExtra.TimeChanged);
    return [
        `${title}.`,
        text,
        change?.text,
        pickup && `${momentLabel}: ${pickupText(pickup, locale)}.`,
    ]
        .filter(Boolean)
        .join(' ');
}

function reviewOf(
    { contact, number, pickup }: OrderView,
    { google }: SiteSettings,
    row: OrderRow,
): ShownOrder['review'] {
    return pickup === null
        ? null
        : {
              mayLeave: mayLeave(OutsideService.Google),
              merchantId: google.merchantAccountId,
              order: {
                  email: contact.email ?? '',
                  hasFailed:
                      row < OrderRow.ReceivedPaid || row > OrderRow.PickedUp,
                  number,
                  pickupDay: pickup.day,
              },
          };
}

function linkToKeep(
    order: AskedOrder,
    { messagesBy }: OrderView,
    ways: ConfirmationWays,
    { locale }: OrderWords,
): string | null {
    return order.key !== null && confirmationWay(messagesBy, ways) === null
        ? new URL(
              localizedPath(privateAddress(order), locale),
              environment.SITE_ADDRESS,
          ).href
        : null;
}

function reviewsOf({ lines, state }: OrderView): ShownOrder['reviews'] {
    if (state !== OrderState.PickedUp) {
        return [];
    }
    const names = new Map(
        lines.flatMap(({ address, localAddress, name }) =>
            address === null
                ? []
                : [[routes.dish({ address, localAddress }), name] as const],
        ),
    );
    return [...names].map(([address, name]) => ({
        name,
        url: `${address}#reviews`,
    }));
}

function lineOf({
    address,
    choices,
    id,
    localAddress,
    name,
    photo,
    pieceCents,
    unit,
}: OrderView['lines'][number]) {
    return {
        address,
        choices,
        id,
        name,
        photo,
        pieceCents,
        unit,
        ...(localAddress !== undefined && { localAddress }),
    };
}

function entriesOf(view: OrderView): ShownOrder['entries'] {
    const shownDish = ({ line, ...dish }: OrderedDish) => ({
        ...dish,
        line: lineOf(line),
    });
    return orderEntries(view).map((entry) =>
        isPackage(entry)
            ? { ...entry, dishes: entry.dishes.map(shownDish) }
            : shownDish(entry),
    );
}

function sumsOf(view: OrderView): ShownOrder['sums'] {
    const { coupons, removed, vat, ...sums } = orderSums(view);
    return {
        ...sums,
        coupons: [...coupons],
        removed: [...removed],
        vat: [...vat],
    };
}

interface OrderToShow {
    readonly account: AccountTexts;
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly pages: ShopPages;
    readonly settings: SiteSettings;
    readonly view: OrderView;
    readonly words: OrderWords;
}

export function showOrder({
    account,
    isSignedIn,
    order,
    pages,
    settings,
    view,
    words,
}: OrderToShow): ShownOrder {
    const { company, messages, points, reviews } = settings;
    const { locale } = words;
    const { collector, contact, note, number, pickup, placedAt } = view;
    const state = withLaterText(
        orderState(view, {
            ...words,
            isSignedIn,
            phone: phoneInGroups(company.phone),
            pointsAreOn: points.enabled,
            ways: messages,
        }),
    );
    const { drawing, extras, momentLabel, row, steps, text, title, tone } =
        state;
    const places = { googleUrl: reviews.googleUrl, order, pages };
    const hasSteps = steps.length > 0;
    return {
        buttons: usableButtons(state.buttons, places).map((button) => ({
            ...button,
            isBelow: isBelow(button.action, hasSteps),
        })),
        collector,
        contact: {
            name: `${contact.firstName} ${contact.lastName}`.trim(),
            phone: contact.phone,
        },
        drawing,
        entries: entriesOf(view),
        extras: extras.map(({ buttons, kind, text: line }) => ({
            buttons: usableButtons(buttons, places),
            kind,
            text: line,
        })),
        following: followingOf(row),
        isReceived: row >= OrderRow.ReceivedPaid,
        linkToKeep: linkToKeep(order, view, messages, words),
        note,
        number,
        pickup: pickup && {
            clock: pickupClockText(pickup, locale),
            day: unbroken(dayWithoutYearText(pickup.day, locale)),
            label: momentLabel,
            shownDay: pickupDayTexts(account, { day: pickup.day, locale }),
        },
        placedAt: {
            date: dateText(placedAt, locale),
            time: timeOf(new Date(placedAt)),
        },
        receipts: view.receipts,
        receivedAt: view.receivedAt,
        review: reviewOf(view, settings, row),
        reviews: reviewsOf(view),
        spoken: spokenText(state, view, words),
        steps: [...steps],
        sums: sumsOf(view),
        text,
        title,
        tone,
    };
}

export async function readShownOrder(
    order: AskedOrder,
    { isReturning }: { readonly isReturning: boolean },
): Promise<Refusal | ShownOrder> {
    const [view, settings, session, pages, words, account] = await Promise.all([
        isReturning ? readReturned(order) : readOrder(order),
        readSettings(),
        readSession(),
        readShopPages(),
        readOrderWords(),
        getTranslations('account'),
    ]);
    if (isProblem(view)) {
        return view;
    }
    return isProblem(settings)
        ? settings
        : showOrder({
              account,
              isSignedIn: session !== null,
              order,
              pages,
              settings,
              view,
              words,
          });
}
