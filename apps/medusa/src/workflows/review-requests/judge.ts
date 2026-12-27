import type { MedusaContainer } from '@medusajs/framework/types';
import type { LinkAddress } from '@minomarkt/emails/lib/addresses';
import { LinkParameter } from '@minomarkt/shared/link-parameters';
import { shownAddress } from '@minomarkt/shared/placed';
import type { ReviewsSettings } from '@minomarkt/shared/settings/reviews';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    RefusalKind,
    ReviewRequestState,
} from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';

import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { hasRefusal } from '~/workflows/messages/has-refusal';
import { readUsable } from '~/workflows/messages/person-message';
import type { CustomerOrder } from '~/workflows/orders/read/customer-order';

const MOST_DISHES = 5;

const FROM_THE_MAIL = {
    utm_source: 'review_request',
    utm_medium: 'email',
} as const;

export function stopAddresses(accessKey: string): {
    readonly stopAddress: LinkAddress;
    readonly stopAtOnceAddress: LinkAddress;
} {
    const key = new URLSearchParams({ [LinkParameter.Key]: accessKey });
    return {
        stopAddress: `/afmelden/?${key}`,
        stopAtOnceAddress: `/api/afmelden?${key}`,
    };
}

export function dishesToReview(
    { lines }: Pick<CustomerOrder, 'lines'>,
    accessKey: string,
) {
    const parts = new URLSearchParams({
        ...FROM_THE_MAIL,
        [LinkParameter.Key]: accessKey,
    });
    const visible = new Map(
        lines.flatMap(({ address, dishId, localAddress, name, photo }) =>
            address === null || dishId === null
                ? []
                : [
                      [
                          dishId,
                          {
                              address: `/gerecht/${shownAddress({ address, localAddress })}/?${parts}#reviews`,
                              name,
                              photo,
                          },
                      ] as const,
                  ],
        ),
    );
    return visible.values().take(MOST_DISHES).toArray();
}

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
    [ReviewSkip.Stopped]: ReviewRequestState.Stopped,
} as const satisfies Readonly<Partial<Record<ReviewSkip, ReviewRequestState>>>;

export interface OrderToJudge {
    readonly now: Date;
    readonly order: CustomerOrder;
    readonly record: OrderRow;
    readonly settings: ReviewsSettings;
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
    if (await hasRefusal(scope, record.email_key, RefusalKind.Review)) {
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
