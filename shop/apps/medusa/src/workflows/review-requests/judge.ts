import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReviewsSettings } from '@minomarkt/shared/settings/reviews';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    RefusalKind,
    ReviewRequestState,
} from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';

import type { OrderRow } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';
import { readUsable } from '../messages/person-message.ts';
import type { CustomerOrder } from '../orders/read/customer-order.ts';
import { dishesToReview } from './review-links.ts';

export const DAYS_AFTER_PICKUP = 7;

export const ReviewSkip = {
    NotPickedUp: 'not_picked_up',
    NoAddress: 'no_address',
    HandedOverTogether: 'handed_over_together',
    NoConsent: 'no_consent',
    Stopped: 'stopped',
    AskedRecently: 'asked_recently',
    NothingToAsk: 'nothing_to_ask',
} as const;

export type ReviewSkip = (typeof ReviewSkip)[keyof typeof ReviewSkip];

export const FINAL_STATES = {
    [ReviewSkip.NoAddress]: ReviewRequestState.NoAddress,
    [ReviewSkip.HandedOverTogether]: ReviewRequestState.HandedOverTogether,
    [ReviewSkip.NoConsent]: ReviewRequestState.NoConsent,
    [ReviewSkip.Stopped]: ReviewRequestState.Stopped,
} as const satisfies Readonly<
    Partial<Record<ReviewSkip, ReviewRequestState>>
>;

export interface OrderToJudge {
    readonly now: Date;
    readonly order: CustomerOrder;
    readonly record: OrderRow;
    readonly settings: ReviewsSettings;
}

async function isStopped(
    scope: MedusaContainer,
    { email_key: emailKey, phone_key: phoneKey }: OrderRow,
): Promise<boolean> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const keys = [
        ...(emailKey === null ? [] : [{ email_key: emailKey }]),
        ...(phoneKey === null ? [] : [{ phone_key: phoneKey }]),
    ];
    if (keys.length === 0) {
        return false;
    }
    const refusals = await people.listMessageRefusals(
        { $or: keys, kind: RefusalKind.Review },
        { select: ['id'], take: 1 },
    );
    return refusals.length > 0;
}

async function wasAskedRecently(
    scope: MedusaContainer,
    { now, record, settings: { pauseDays } }: OrderToJudge,
): Promise<boolean> {
    if (record.email_key === null || pauseDays === 0) {
        return false;
    }
    const orders = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { email_key: record.email_key },
            { select: ['order_id'] },
        );
    const asked = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests(
            {
                order_id: orders.map(({ order_id: orderId }) => orderId),
                sent_at: { $gte: subDays(now, pauseDays) },
            },
            { select: ['id'], take: 1 },
        );
    return asked.length > 0;
}

export async function judgeOrder(
    scope: MedusaContainer,
    given: OrderToJudge,
): Promise<ReviewSkip | null> {
    const { order, record, settings } = given;
    if (record.state !== OrderState.PickedUp) {
        return ReviewSkip.NotPickedUp;
    }
    const { email } = await readUsable(scope, { email: order.contact.email });
    if (email === null) {
        return ReviewSkip.NoAddress;
    }
    if (record.handed_over_together) {
        return ReviewSkip.HandedOverTogether;
    }
    if (!record.review_notice || record.review_objection) {
        return ReviewSkip.NoConsent;
    }
    if (await isStopped(scope, record)) {
        return ReviewSkip.Stopped;
    }
    if (
        dishesToReview(order, record.access_key).length === 0 &&
        settings.googleUrl === ''
    ) {
        return ReviewSkip.NothingToAsk;
    }
    return (await wasAskedRecently(scope, given))
        ? ReviewSkip.AskedRecently
        : null;
}
