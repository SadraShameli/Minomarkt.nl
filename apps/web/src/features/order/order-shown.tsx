import 'server-only';

import { confirmationWay } from '@minomarkt/shared/confirmation-way';
import { localizedPath } from '@minomarkt/shared/locale-path';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type {
    ConfirmationWays,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { PaymentState } from '@minomarkt/shared/values/order';
import type { ComponentProps, ReactNode } from 'react';

import { phoneInGroups } from '~/components/page/contact-details';
import { Panels } from '~/components/page/panels';
import { environment } from '~/environment';
import type { CustomerReviews } from '~/features/measuring';
import { pickupText } from '~/lib/dutch';
import { readSession } from '~/server/session';
import { readOrder, readSettings, settlePayment } from '~/server/shop';

import { type Following, followingOf } from './following';
import { type AskedOrder, privateAddress } from './order-address';
import { usableButtons } from './order-buttons';
import { OrderCards } from './order-cards';
import { Unseen, unseenAfter } from './order-hidden';
import { OrderOpening } from './order-opening';
import {
    OrderAction,
    type OrderButton,
    OrderExtra,
    OrderRow,
    orderState,
    type OrderStateView,
    type OrderWords,
} from './order-state';
import { readOrderWords } from './order-words';
import { readShopPages, type ShopPages } from './shop-pages';

type ReviewQuestion = Pick<
    ComponentProps<typeof CustomerReviews>,
    'mayLeave' | 'merchantId' | 'order'
>;

export interface ShownOrder {
    readonly content: ReactNode;
    readonly following: Following | null;
    readonly isReceived: boolean;
    readonly review: ReviewQuestion | null;
    readonly spoken: string;
}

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
        !NOT_SETTLED.has(view.lastAttempt.state)
    ) {
        return view;
    }
    const settled = await settlePayment(order);
    return isProblem(settled) ? view : settled;
}

function withLaterText(state: OrderStateView): OrderStateView {
    const { laterText } = state;
    const isLater =
        laterText !== null &&
        Date.now() - Date.parse(laterText.since) >=
            laterText.afterSeconds * MILLISECONDS;
    return isLater ? { ...state, text: laterText.text } : state;
}

function isBelow({ action }: OrderButton, hasSteps: boolean): boolean {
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
): ReviewQuestion | null {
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

export function showOrder({
    isSignedIn,
    order,
    pages,
    settings,
    view,
    words,
}: {
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly pages: ShopPages;
    readonly settings: SiteSettings;
    readonly view: OrderView;
    readonly words: OrderWords;
}): ShownOrder {
    const { company, messages, points, reviews } = settings;
    const state = withLaterText(
        orderState(view, {
            ...words,
            isSignedIn,
            phone: phoneInGroups(company.phone),
            pointsAreOn: points.enabled,
            ways: messages,
        }),
    );
    const { buttons, row, steps } = state;
    const places = { googleUrl: reviews.googleUrl, order, pages };
    const hasSteps = steps.length > 0;
    const above = buttons.filter((button) => !isBelow(button, hasSteps));
    const below = buttons.filter((button) => isBelow(button, hasSteps));
    return {
        content: (
            <Panels>
                <OrderOpening
                    buttons={usableButtons(above, places)}
                    order={order}
                    state={state}
                    view={view}
                />
                <OrderCards
                    buttons={usableButtons(below, places)}
                    company={company}
                    isSignedIn={isSignedIn}
                    linkToKeep={linkToKeep(order, view, messages, words)}
                    places={places}
                    state={state}
                    view={view}
                />
            </Panels>
        ),
        following: followingOf(row),
        isReceived: row >= OrderRow.ReceivedPaid,
        review: reviewOf(view, settings, row),
        spoken: spokenText(state, view, words),
    };
}

export async function readShownOrder(
    order: AskedOrder,
    { isReturning }: { readonly isReturning: boolean },
): Promise<ShownOrder | Unseen> {
    const [view, settings, session, pages, words] = await Promise.all([
        isReturning ? readReturned(order) : readOrder(order),
        readSettings(),
        readSession(),
        readShopPages(),
        readOrderWords(),
    ]);
    if (isProblem(view)) {
        return unseenAfter(view);
    }
    return isProblem(settings)
        ? Unseen.OutOfReach
        : showOrder({
              isSignedIn: session !== null,
              order,
              pages,
              settings,
              view,
              words,
          });
}

export function isShown(answer: ShownOrder | Unseen): answer is ShownOrder {
    return typeof answer !== 'string';
}
