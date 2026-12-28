import type { MedusaContainer } from '@medusajs/framework/types';
import type { MailRequest } from '@minomarkt/emails/lib/values';
import { LimitName } from '@minomarkt/shared/limits';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { countAttempt, giveBackAttempt } from '~/api/limits/count';
import { readSettings } from '~/modules/system/settings/read';
import { hasMonthRoom } from '~/workflows/messages/tell-mail-limit';

import type { RequestMailKind } from './request-views';

type MailedRequest = Pick<MailRequest, 'box' | 'email' | 'form'>;

export interface CountedLimit {
    readonly name: LimitName;
    readonly subject: string;
}

interface WantedMail {
    readonly kind: RequestMailKind;
    readonly limits: readonly CountedLimit[];
}

export interface MailPlan {
    readonly counted: readonly CountedLimit[];
    readonly isReceiptLeftOut: boolean;
    readonly queued: readonly RequestMailKind[];
    readonly skipped: readonly RequestMailKind[];
}

const EVERYBODY = 'everybody';

const total: CountedLimit = {
    name: LimitName.FormMailTotal,
    subject: EVERYBODY,
};

function wantedMails({ box, email, form }: MailedRequest): WantedMail[] {
    if (box !== RequestBox.Active && box !== RequestBox.Doubtful) {
        return [];
    }
    if (form === FormKind.Newsletter) {
        return [{ kind: MessageKind.ShopFormNewsletter, limits: [total] }];
    }
    if (box === RequestBox.Doubtful) {
        return [
            {
                kind: MessageKind.ShopFormDoubtful,
                limits: [
                    { name: LimitName.DoubtfulFormMail, subject: EVERYBODY },
                    total,
                ],
            },
        ];
    }
    return [
        { kind: MessageKind.ShopFormNew, limits: [total] },
        ...(email === null
            ? []
            : [
                  {
                      kind: MessageKind.FormReceipt,
                      limits: [
                          { name: LimitName.FormReceipt, subject: email },
                          total,
                      ],
                  },
              ]),
    ];
}

function awaitsReceipt({ box, email, form }: MailedRequest): boolean {
    return (
        email !== null &&
        form !== FormKind.Newsletter &&
        (box === RequestBox.Active || box === RequestBox.Doubtful)
    );
}

export async function planMails(
    scope: MedusaContainer,
    request: MailedRequest,
): Promise<MailPlan> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    const counted: CountedLimit[] = [];
    const queued: RequestMailKind[] = [];
    const skipped: RequestMailKind[] = [];

    async function isWithin(limits: readonly CountedLimit[]) {
        for (const limit of limits) {
            const { allowed } = await countAttempt(limit.name, limit.subject);
            if (!allowed) {
                return false;
            }
            counted.push(limit);
        }
        return true;
    }

    for (const { kind, limits } of wantedMails(request)) {
        const isMailOn = kinds[kind];
        if (isMailOn) {
            const mayGo =
                (await hasMonthRoom(scope, kind)) && (await isWithin(limits));
            (mayGo ? queued : skipped).push(kind);
        }
    }
    const hasReceipt = [...queued, ...skipped].includes(
        MessageKind.FormReceipt,
    );
    return {
        counted,
        isReceiptLeftOut: awaitsReceipt(request) && !hasReceipt,
        queued,
        skipped,
    };
}

export async function giveBackMails(
    counted: readonly CountedLimit[],
): Promise<void> {
    for (const { name, subject } of counted) {
        await giveBackAttempt(name, subject);
    }
}
