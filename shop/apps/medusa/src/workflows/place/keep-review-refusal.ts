import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { type OrderRow, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

type Person = Pick<OrderRow, 'email_key' | 'phone_key'>;

async function saveRefusal(
    scope: MedusaContainer,
    { email_key: emailKey, phone_key: phoneKey }: Person,
): Promise<string | null> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const [known] = await people.listMessageRefusals(
        { email_key: emailKey, kind: RefusalKind.Review },
        { select: ['id'], take: 1 },
    );
    if (known) {
        return null;
    }
    const { id } = await people.createMessageRefusals({
        email_key: emailKey,
        kind: RefusalKind.Review,
        phone_key: phoneKey,
        time: new Date(),
    });
    return id;
}

export const keepReviewRefusal = createStep(
    'keep-review-refusal',
    async ({ orderId }: { orderId: string }, { container }) => {
        const record = await readRecord(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        const { email_key: emailKey, review_objection: isRefused } = record;
        const refusalId =
            isRefused && emailKey !== null
                ? await underSmallLock(
                      container,
                      SmallLock.address(emailKey),
                      () => saveRefusal(container, record),
                  )
                : null;
        return new StepResponse(undefined, refusalId);
    },
    async (refusalId, { container }) => {
        if (refusalId) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deleteMessageRefusals(refusalId);
        }
    },
);
