import 'server-only';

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

import { type AskedOrder, privateAddress } from './order-address';
import { usableButtons } from './order-buttons';
import { OrderCards } from './order-cards';
import { Unseen, unseenAfter } from './order-hidden';
import { OrderOpening } from './order-opening';
import {
    isConfirmed,
    OrderAction,
    type OrderButton,
    OrderExtra,
    OrderRow,
    orderState,
    type OrderStateView,
} from './order-state';
import { readShopPages, type ShopPages } from './shop-pages';

interface Following {
    readonly mostQuestions: number | null;
    readonly pauseMs: number;
}

const WAITING_FOR_PAYMENT: Following = {
    mostQuestions: 24,
    pauseMs: 5000,
};

const WAITING_FOR_PICKUP: Following = {
    mostQuestions: null,
    pauseMs: 30_000,
};

export function followingOf(row: OrderRow): Following | null {
    if (row <= OrderRow.PaymentOpen) {
        return WAITING_FOR_PAYMENT;
    }
    return row >= OrderRow.ReceivedPaid && row <= OrderRow.Ready
        ? WAITING_FOR_PICKUP
        : null;
}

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

const ALWAYS_BELOW: ReadonlySet<OrderAction> = new Set([
    OrderAction.Review,
    OrderAction.Withdraw,
]);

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
): string {
    const change = extras.find(({ kind }) => kind === OrderExtra.TimeChanged);
    return [
        `${title}.`,
        text,
        change?.text,
        pickup && `${momentLabel}: ${pickupText(pickup)}.`,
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
    view: OrderView,
    ways: ConfirmationWays,
): string | null {
    return order.key !== null && !isConfirmed(view, ways)
        ? new URL(privateAddress(order), environment.SITE_ADDRESS).href
        : null;
}

export function showOrder({
    isSignedIn,
    order,
    pages,
    settings,
    view,
}: {
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly pages: ShopPages;
    readonly settings: SiteSettings;
    readonly view: OrderView;
}): ShownOrder {
    const { company, messages, points, reviews } = settings;
    const state = withLaterText(
        orderState(view, {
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
                    linkToKeep={linkToKeep(order, view, messages)}
                    places={places}
                    state={state}
                    view={view}
                />
            </Panels>
        ),
        following: followingOf(row),
        isReceived: row >= OrderRow.ReceivedPaid,
        review: reviewOf(view, settings, row),
        spoken: spokenText(state, view),
    };
}

export async function readShownOrder(
    order: AskedOrder,
    { isReturning }: { readonly isReturning: boolean },
): Promise<ShownOrder | Unseen> {
    const [view, settings, session, pages] = await Promise.all([
        isReturning ? readReturned(order) : readOrder(order),
        readSettings(),
        readSession(),
        readShopPages(),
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
          });
}

export function isShown(answer: ShownOrder | Unseen): answer is ShownOrder {
    return typeof answer !== 'string';
}
