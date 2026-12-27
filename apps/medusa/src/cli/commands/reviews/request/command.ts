import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ReviewRequestState } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { readSettings } from '~/modules/system/settings/read';
import { SKIP_NAMES } from '~/workflows/reports/read/reviews';
import {
    type JudgedRequest,
    judgeReviewRequest,
    judgeReviewRequests,
    ReviewSkip,
    sendReviewRequest,
    sendReviewRequests,
} from '~/workflows/review-requests/send-review-requests';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

const SUBJECT = 'review-requests';
const NOBODY = 'Er is nu niemand om een beoordeling te vragen.';

const STATE_NAMES = {
    [ReviewRequestState.Sent]: 'Verstuurd',
    [ReviewRequestState.Planned]: 'Nog niet verstuurd',
    [ReviewRequestState.NoAddress]: SKIP_NAMES[ReviewSkip.NoAddress],
    [ReviewRequestState.HandedOverTogether]:
        SKIP_NAMES[ReviewSkip.HandedOverTogether],
    [ReviewRequestState.NoConsent]: SKIP_NAMES[ReviewSkip.NoConsent],
    [ReviewRequestState.Stopped]: SKIP_NAMES[ReviewSkip.Stopped],
} as const satisfies Readonly<Record<ReviewRequestState, string>>;

const RequestInput = z.object({
    order: z
        .string()
        .trim()
        .transform((typed) => typed.replace(/^#/, ''))
        .pipe(z.string().min(1))
        .optional(),
});

async function requireMail(): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages, {
        fresh: true,
    });
    if (!kinds[MessageKind.ReviewRequest]) {
        throw new Error(
            'De mail met de vraag om een beoordeling staat uit bij de instellingen.',
        );
    }
}

async function withLinkNote(lines: string[]): Promise<string[]> {
    const { googleUrl } = await readSettings(SettingGroup.Reviews, {
        fresh: true,
    });
    return googleUrl === ''
        ? [
              ...lines,
              'Er is geen link voor Google ingevuld, dus de mail vraagt alleen naar de gerechten.',
          ]
        : lines;
}

async function readNumbers(
    scope: MedusaContainer,
    requests: readonly JudgedRequest[],
): Promise<ReadonlyMap<string, number>> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: requests.map(({ orderId }) => orderId) },
            { select: ['order_id', 'visible_number'] },
        );
    return new Map(
        records.map((record) => [record.order_id, record.visible_number]),
    );
}

function plannedLine({ skip }: JudgedRequest): string {
    return skip === null ? 'krijgt een verzoek' : SKIP_NAMES[skip];
}

async function lookAtAll(scope: MedusaContainer): Promise<string[]> {
    const planned = (await judgeReviewRequests(scope, new Date())).filter(
        ({ state }) => state === ReviewRequestState.Planned,
    );
    if (planned.length === 0) {
        return [NOBODY];
    }
    const numbers = await readNumbers(scope, planned);
    return planned.map(
        (request) =>
            `#${numbers.get(request.orderId) ?? '-'}: ${plannedLine(request)}`,
    );
}

async function sendAll(scope: MedusaContainer): Promise<string[]> {
    const counts = await sendReviewRequests(scope);
    const lines = Object.values(ReviewRequestState).flatMap((state) =>
        counts[state] === undefined
            ? []
            : [`${STATE_NAMES[state]}: ${counts[state]}`],
    );
    return lines.length === 0 ? [NOBODY] : lines;
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        order: {
            description:
                'Only this order number, also outside the usual days, but never after an opt-out or shortly after an earlier request',
            type: 'string',
        },
    },
    meta: { description: 'Ask customers for a review', name: 'request' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: RequestInput,
            preview: async (scope, { order }) => {
                await requireMail();
                if (order === undefined) {
                    ui.lines(await withLinkNote(await lookAtAll(scope)));
                    return;
                }
                const { order_id: orderId, visible_number: number } =
                    await findRecord(scope, order);
                const judged = await judgeReviewRequest(scope, orderId);
                ui.lines(
                    await withLinkNote([`#${number}: ${plannedLine(judged)}`]),
                );
            },
            run: async (context, { order }) => {
                const { scope } = context;
                await requireMail();
                if (order === undefined) {
                    const sent = await logWork(context, SUBJECT, () =>
                        sendAll(scope),
                    );
                    ui.lines(await withLinkNote(sent));
                    return;
                }
                const { order_id: orderId, visible_number: number } =
                    await findRecord(scope, order);
                const { skip, state } = await logWork(context, orderId, () =>
                    sendReviewRequest(scope, orderId),
                );
                ui.lines(
                    await withLinkNote([
                        `#${number}: ${skip === null ? STATE_NAMES[state] : SKIP_NAMES[skip]}`,
                    ]),
                );
            },
        }),
});
