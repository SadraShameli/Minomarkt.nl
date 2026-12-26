import 'server-only';

import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { OrderState } from '@minomarkt/shared/values/order';
import type { ComponentProps, ReactNode } from 'react';

import { phoneInGroups } from '~/components/page/contact-details';
import { Panels } from '~/components/page/panels';
import {
    accountAddress,
    AccountSection,
    FOOD_ADDRESS,
} from '~/features/account/frame/sections';
import type { CustomerReviews } from '~/features/measuring';
import { pickupText } from '~/lib/dutch';
import { readSession } from '~/server/session';
import { readOrder, readSettings, settlePayment } from '~/server/shop';

import { type Following, followingOf } from './following';
import type { AskedOrder } from './order-address';
import { OrderCards } from './order-cards';
import { Unseen } from './order-hidden';
import { linksOf, type OrderPageLink } from './order-links';
import { OrderOpening } from './order-opening';
import {
    OrderAction,
    type OrderButton,
    OrderExtra,
    OrderRow,
    orderState,
    type OrderStateView,
} from './order-state';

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

const NOT_TO_BE_SEEN: readonly ProblemCode[] = [
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
];

const BELOW_THE_STEPS: readonly OrderAction[] = [
    OrderAction.Again,
    OrderAction.Contact,
];

const ALWAYS_BELOW: readonly OrderAction[] = [
    OrderAction.Review,
    OrderAction.Withdraw,
];

async function readReturned(order: AskedOrder) {
    const view = await readOrder(order);
    if (isProblem(view) || view.state !== OrderState.WaitingForPayment) {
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
        ALWAYS_BELOW.includes(action) ||
        (hasSteps && BELOW_THE_STEPS.includes(action))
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

function furtherLinks(isSignedIn: boolean): OrderPageLink[] {
    const orders = {
        isPayment: false,
        title: 'Bekijk mijn bestellingen',
        url: accountAddress(AccountSection.Orders),
    };
    return isSignedIn ? [orders] : [];
}

export function showOrder({
    isSignedIn,
    order,
    settings,
    view,
}: {
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly settings: SiteSettings;
    readonly view: OrderView;
}): ShownOrder {
    const { company, points, reviews } = settings;
    const state = withLaterText(
        orderState(view, {
            isSignedIn,
            phone: phoneInGroups(company.phone),
            pointsAreOn: points.enabled,
        }),
    );
    const { buttons, row, steps } = state;
    const places = { googleUrl: reviews.googleUrl, order };
    const hasSteps = steps.length > 0;
    const above = buttons.filter((button) => !isBelow(button, hasSteps));
    const below = buttons.filter((button) => isBelow(button, hasSteps));
    return {
        content: (
            <Panels>
                <OrderOpening
                    links={linksOf(above, places)}
                    state={state}
                    view={view}
                />
                <OrderCards
                    company={company}
                    links={[
                        ...furtherLinks(isSignedIn),
                        ...linksOf(below, places),
                        {
                            isPayment: false,
                            title: 'Verder winkelen',
                            url: FOOD_ADDRESS,
                        },
                    ]}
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
    const [view, settings, session] = await Promise.all([
        isReturning ? readReturned(order) : readOrder(order),
        readSettings(),
        readSession(),
    ]);
    if (isProblem(view)) {
        return NOT_TO_BE_SEEN.includes(view.code)
            ? Unseen.Hidden
            : Unseen.OutOfReach;
    }
    return isProblem(settings)
        ? Unseen.OutOfReach
        : showOrder({ isSignedIn: session !== null, order, settings, view });
}

export function isShown(answer: ShownOrder | Unseen): answer is ShownOrder {
    return typeof answer !== 'string';
}
