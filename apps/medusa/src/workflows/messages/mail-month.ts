import type { MedusaContainer } from '@medusajs/framework/types';
import type { AlertValues } from '@minomarkt/emails/lib/alerts';
import { dayOf } from '@minomarkt/shared/dates';
import {
    ALWAYS_MAILED,
    DAYS_OF_MAIL_MONTH,
    MAIL_MONTHS,
    MailMonth,
    type MailPart,
    MAILS_PER_MONTH,
    PART_OF_MAIL,
} from '@minomarkt/shared/mail-month';
import {
    AlertKind,
    MessageChannel,
    type MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { subDays } from 'date-fns';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';

import type { AlertInput } from './raise-alert';

const LETTERS_OF_A_MONTH = 7;

export type MailLimit = AlertValues<typeof AlertKind.MailLimitReached>['limit'];

async function readKindsOfMonth(
    scope: MedusaContainer,
    excludeId?: string,
): Promise<string[]> {
    const rows = await scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
        {
            $or: [
                { state: [MessageState.Open, MessageState.Sending] },
                { service_number: { $ne: null } },
            ],
            ...(excludeId && { id: { $ne: excludeId } }),
            channel: MessageChannel.Email,
            created_at: { $gte: subDays(new Date(), DAYS_OF_MAIL_MONTH) },
        },
        { select: ['kind'], take: null },
    );
    return rows.map(({ kind }) => kind);
}

function kindsOf(part: MailPart): ReadonlySet<string> {
    return new Set(
        Object.entries(PART_OF_MAIL)
            .filter(([, own]) => own === part)
            .map(([kind]) => kind),
    );
}

export async function findUsedUp(
    scope: MedusaContainer,
    kind: MessageKind,
    excludeId?: string,
): Promise<MailMonth | null> {
    const part = PART_OF_MAIL[kind];
    if (part === null || ALWAYS_MAILED.has(kind)) {
        return null;
    }
    const kinds = await readKindsOfMonth(scope, excludeId);
    const own = kindsOf(part);
    if (kinds.filter((one) => own.has(one)).length >= MAIL_MONTHS[part]) {
        return part;
    }
    return kinds.length >= MAIL_MONTHS[MailMonth.All] ? MailMonth.All : null;
}

export async function isMonthNearlyUsed(
    scope: MedusaContainer,
): Promise<boolean> {
    const kinds = await readKindsOfMonth(scope);
    return kinds.length >= MAIL_MONTHS[MailMonth.All];
}

export async function isMonthFull(scope: MedusaContainer): Promise<boolean> {
    const kinds = await readKindsOfMonth(scope);
    return kinds.length >= MAILS_PER_MONTH;
}

export function mailLimitAlert(limit: MailLimit): AlertInput {
    const today = dayOf(new Date());
    const period = Object.hasOwn(MAIL_MONTHS, limit)
        ? today.slice(0, LETTERS_OF_A_MONTH)
        : today;
    return {
        kind: AlertKind.MailLimitReached,
        subject: { id: `${limit}:${period}`, type: 'limit' },
        values: { limit },
    };
}
