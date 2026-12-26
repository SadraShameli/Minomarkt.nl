import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ReviewRequestState } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { SKIP_NAMES } from '../../workflows/reports/read/reviews.ts';
import {
    type JudgedRequest,
    judgeReviewRequest,
    judgeReviewRequests,
    ReviewSkip,
    sendReviewRequest,
    sendReviewRequests,
} from '../../workflows/review-requests/send-review-requests.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import {
    type CommandAnswer,
    defineCommand,
    defineWork,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';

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

const RequestInput = z.strictObject({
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

async function withLinkNote(
    lines: readonly string[],
): Promise<CommandAnswer> {
    const { googleUrl } = await readSettings(SettingGroup.Reviews, {
        fresh: true,
    });
    return {
        lines:
            googleUrl === ''
                ? [
                      ...lines,
                      'Er is geen link voor Google ingevuld, dus de mail vraagt alleen naar de gerechten.',
                  ]
                : lines,
    };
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

export default defineCommand({
    summary: 'Beoordelingen',
    works: {
        request: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: RequestInput,
            run: async (context, { order }) => {
                const { scope } = context;
                await requireMail();
                if (order === undefined) {
                    return withLinkNote(
                        await logWork(context, SUBJECT, () => sendAll(scope)),
                    );
                }
                const { order_id: orderId, visible_number: number } =
                    await findRecord(scope, order);
                const { skip, state } = await logWork(context, orderId, () =>
                    sendReviewRequest(scope, orderId),
                );
                return withLinkNote([
                    `#${number}: ${skip === null ? STATE_NAMES[state] : SKIP_NAMES[skip]}`,
                ]);
            },
            summary:
                'Vraagt klanten om een beoordeling: [order=<nummer>, ook buiten de gewone dagen, maar nooit na een afmelding of kort na een eerder verzoek]',
            test: async ({ scope }, { order }) => {
                await requireMail();
                if (order === undefined) {
                    return withLinkNote(await lookAtAll(scope));
                }
                const { order_id: orderId, visible_number: number } =
                    await findRecord(scope, order);
                return withLinkNote([
                    `#${number}: ${plannedLine(await judgeReviewRequest(scope, orderId))}`,
                ]);
            },
        }),
    },
});
