import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import {
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { BlockReason, RefusalKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { describeError } from '../../lib/describe-error.ts';
import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { addBlock, endBlocks } from './blocked-addresses.ts';
import { hasSmsKind } from './channels.ts';
import { raiseMessageFailed } from './message-alerts.ts';
import { isAlert, type MessageRow } from './message-row.ts';
import { raiseAlertAlone } from './raise-alert.ts';
import { openContent } from './saved-content.ts';
import { sendMessage } from './send-message.ts';
import { switchToSms } from './switch-to-sms.ts';

const MESSAGE_TAG = 'message';
const REPORTS = 'mail-events';
const MAIL_TO_THE_SHOP = 'E-mail aan de winkel';

export const RELEASED_BY_LETTERMINT = 'lettermint';

const ReportKind = {
    Bounced: 'message.hard_bounced',
    Complaint: 'message.spam_complaint',
    Failed: 'message.failed',
    PolicyRejected: 'message.policy_rejected',
    Suppressed: 'message.suppressed',
    SuppressionAdded: 'suppression.added',
    SuppressionRemoved: 'suppression.removed',
    Unsubscribed: 'message.unsubscribed',
} as const;

type ReportKind = (typeof ReportKind)[keyof typeof ReportKind];

const SuppressionReason = {
    Complaint: 'spam_complaint',
    HardBounce: 'hard_bounce',
    Unsubscribe: 'unsubscribe',
} as const;

export const MailReport = z.object({
    data: z.record(z.string(), z.unknown()),
    event: z.string(),
    id: z.string().min(1),
    sandbox: z.boolean().optional(),
    test: z.boolean().optional(),
    timestamp: z.string(),
});

export type MailReport = z.infer<typeof MailReport>;

const AboutMessage = z.object({
    reason: z.string().nullish(),
    recipient: z.string().nullish(),
    tags: z
        .array(z.object({ name: z.string(), value: z.string() }))
        .default([]),
});

type AboutMessage = z.infer<typeof AboutMessage>;

const Suppression = z.object({
    reason: z.string(),
    type: z.string(),
    value: z.string(),
});

const BLOCKS_BY_SUPPRESSION: ReadonlyMap<string, BlockReason> = new Map([
    [SuppressionReason.Complaint, BlockReason.Complaint],
    [SuppressionReason.HardBounce, BlockReason.DoesNotExist],
]);

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

function readKind({ event, sandbox, test }: MailReport): ReportKind | null {
    if (sandbox || test) {
        return null;
    }
    return Object.values(ReportKind).find((kind) => kind === event) ?? null;
}

async function readRow(
    scope: MedusaContainer,
    { tags }: AboutMessage,
): Promise<MessageRow | null> {
    const id = tags.find(({ name }) => name === MESSAGE_TAG)?.value;
    if (id === undefined) {
        return null;
    }
    const [row] = await systemOf(scope).listMessages({ id }, { take: 1 });
    if (row?.state === MessageState.Sending) {
        throw new Error('The message is still being sent');
    }
    return row?.channel === MessageChannel.Email ? row : null;
}

async function readShopReceiver(
    scope: MedusaContainer,
    email: string,
): Promise<string | null> {
    const wanted = email.trim().toLowerCase();
    const { shopMailbox } = await readSettings(SettingGroup.Messages);
    if (shopMailbox.toLowerCase() === wanted) {
        return 'mailbox';
    }
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ on: true, removed_at: null });
    return (
        members.find((member) => member.email.toLowerCase() === wanted)?.id ??
        null
    );
}

async function blockReceiver(
    scope: MedusaContainer,
    email: string,
    reason: BlockReason,
    at: Date,
): Promise<void> {
    const receiver = await readShopReceiver(scope, email);
    if (receiver !== null) {
        await raiseAlertAlone(scope).run({
            input: {
                kind: AlertKind.MessageFailed,
                subject: {
                    event: dayOf(at),
                    id: receiver,
                    type: 'shop_receiver',
                },
                values: {
                    channel: MessageChannel.Email,
                    lastTriedAt: at.toISOString(),
                    message: MAIL_TO_THE_SHOP,
                    orderNumber: null,
                },
            },
        });
    }
    await addBlock(scope, { at, email, reason });
}

async function refuseReviews(
    scope: MedusaContainer,
    email: string,
    at: Date,
): Promise<void> {
    const { emailKey } = personKeys({ email });
    if (!emailKey) {
        return;
    }
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const refusal = { email_key: emailKey, kind: RefusalKind.Review };
    const [known] = await people.listMessageRefusals(refusal, { take: 1 });
    if (!known) {
        await people.createMessageRefusals({ ...refusal, time: at });
    }
}

async function markFailed(
    scope: MedusaContainer,
    row: MessageRow,
    event: ReportKind,
): Promise<void> {
    await systemOf(scope).updateMessages({
        id: row.id,
        last_error: event,
        state: MessageState.Failed,
        values: null,
    });
}

async function reportFailed(
    scope: MedusaContainer,
    row: MessageRow,
    event: ReportKind,
): Promise<void> {
    if (isAlert(row)) {
        captureException(new Error('An alert did not arrive'), {
            tags: { event, kind: row.kind },
        });
    } else {
        await raiseMessageFailed(scope, row);
    }
    await markFailed(scope, row, event);
}

async function sendBySms(
    scope: MedusaContainer,
    row: MessageRow,
): Promise<void> {
    const isSwitched =
        row.values !== null &&
        (await switchToSms(scope, row, openContent(row.values)));
    if (isSwitched) {
        await sendMessage(scope).run({ input: { messageId: row.id } });
    } else if (hasSmsKind(row.kind)) {
        await reportFailed(scope, row, ReportKind.Suppressed);
    } else {
        await markFailed(scope, row, ReportKind.Suppressed);
    }
}

async function handleSuppressed(
    scope: MedusaContainer,
    about: AboutMessage,
    at: Date,
): Promise<void> {
    const { reason, recipient } = about;
    const row = await readRow(scope, about);
    if (recipient && reason === SuppressionReason.Unsubscribe) {
        await refuseReviews(scope, recipient, at);
    } else if (recipient) {
        await blockReceiver(
            scope,
            recipient,
            BLOCKS_BY_SUPPRESSION.get(reason ?? '') ??
                BlockReason.DoesNotExist,
            at,
        );
    }
    if (row) {
        await sendBySms(scope, row);
    }
}

async function handleReport(
    scope: MedusaContainer,
    kind: ReportKind,
    { data, timestamp }: MailReport,
): Promise<void> {
    const at = new Date(timestamp);
    if (
        kind === ReportKind.SuppressionAdded ||
        kind === ReportKind.SuppressionRemoved
    ) {
        const { reason, type, value } = Suppression.parse(data);
        const block = BLOCKS_BY_SUPPRESSION.get(reason);
        if (type !== 'email' || reason === SuppressionReason.Unsubscribe) {
            return;
        }
        if (kind === ReportKind.SuppressionRemoved) {
            await endBlocks(scope, {
                email: value,
                releasedBy: RELEASED_BY_LETTERMINT,
                until: at,
            });
        } else if (block !== undefined) {
            await blockReceiver(scope, value, block, at);
        }
        return;
    }
    const about = AboutMessage.parse(data);
    const { recipient } = about;
    switch (kind) {
        case ReportKind.Bounced:
        case ReportKind.Complaint: {
            const isBounce = kind === ReportKind.Bounced;
            const row = isBounce ? await readRow(scope, about) : null;
            if (recipient) {
                await blockReceiver(
                    scope,
                    recipient,
                    isBounce
                        ? BlockReason.DoesNotExist
                        : BlockReason.Complaint,
                    at,
                );
            }
            if (row) {
                await markFailed(scope, row, kind);
            }
            return;
        }
        case ReportKind.Failed:
        case ReportKind.PolicyRejected: {
            const row = await readRow(scope, about);
            if (row) {
                await reportFailed(scope, row, kind);
            }
            return;
        }
        case ReportKind.Suppressed:
            await handleSuppressed(scope, about, at);
            return;
        case ReportKind.Unsubscribed:
            if (recipient) {
                await refuseReviews(scope, recipient, at);
            }
            return;
    }
}

async function requireComplete(
    system: SystemService,
    turn: string,
): Promise<void> {
    const [run] = await system.listJobRuns({ job: REPORTS, turn });
    if (!run?.complete) {
        throw new Error('The same report is still being handled');
    }
}

const handleReportStep = createStep(
    'handle-mail-report',
    async (report: MailReport, { container }) => {
        const kind = readKind(report);
        if (kind === null) {
            return new StepResponse(false);
        }
        const system = systemOf(container);
        const id = await system.claimJobRun({
            job: REPORTS,
            repeatsFailed: true,
            turn: report.id,
        });
        if (id === null) {
            await requireComplete(system, report.id);
            return new StepResponse(false);
        }
        try {
            await handleReport(container, kind, report);
        } catch (error) {
            await system.updateJobRuns({
                error: describeError(error),
                finished_at: new Date(),
                id,
            });
            throw error;
        }
        await system.updateJobRuns({
            complete: true,
            finished_at: new Date(),
            id,
        });
        return new StepResponse(true);
    },
);

export const blockAddress = createWorkflow(
    'block-address',
    (report: WorkflowData<MailReport>) =>
        new WorkflowResponse(handleReportStep(report)),
);
