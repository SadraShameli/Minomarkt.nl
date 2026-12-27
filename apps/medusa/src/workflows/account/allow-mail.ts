import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    answerWithoutCounter,
    countAttempt,
    giveBackAttempt,
    isReached,
    type LimitAnswer,
} from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';
import type { MailLimit } from '~/workflows/messages/mail-month';
import {
    hasMonthRoom,
    requireMonthRoom,
    tellMailLimit,
} from '~/workflows/messages/tell-mail-limit';

const EVERYBODY = '';

async function requireSwitchedOn(kind: MessageKind): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    const isMailOn = kinds[kind];
    if (!isMailOn) {
        throwProblem(ProblemCode.MessageOff, { kind });
    }
}

async function hasRoom(
    scope: MedusaContainer,
    limit: MailLimit,
    { allowed, isUncounted }: LimitAnswer,
): Promise<boolean> {
    if (!allowed && !isUncounted) {
        await tellMailLimit(scope, limit);
    }
    return allowed;
}

async function requireRoom(
    scope: MedusaContainer,
    kind: MessageKind,
    answer: LimitAnswer,
): Promise<void> {
    if (!(await hasRoom(scope, LimitName.AccountMailTotal, answer))) {
        await requireMonthRoom(scope, kind);
        throwProblem(ProblemCode.MailLimit, { period: MailLimitPeriod.Day });
    }
}

export async function countVisitor(
    limit: LimitName,
    visitor: string | null,
): Promise<void> {
    const { allowed, waitSeconds } =
        visitor === null
            ? answerWithoutCounter(limit, 'No subject')
            : await countAttempt(limit, visitor);
    if (!allowed) {
        throwProblem(ProblemCode.TooManyAttempts, { limit, waitSeconds });
    }
}

export async function requireRoomForMail(
    scope: MedusaContainer,
    kind: MessageKind,
    visitor: string | null,
): Promise<void> {
    await requireSwitchedOn(kind);
    await requireMonthRoom(scope, kind);
    await countVisitor(LimitName.MagicLinkIpDay, visitor);
    await requireRoom(scope, kind, await isReached(LimitName.AccountMailTotal));
}

export async function mayMailNewAddress(
    scope: MedusaContainer,
    visitor: string,
): Promise<boolean> {
    const total = LimitName.NewAddressMailTotal;
    return (
        (await isReached(LimitName.RegisterIp, visitor)).allowed &&
        (await hasMonthRoom(scope, MessageKind.SignInLinkNew)) &&
        (await countAttempt(LimitName.NewAddressMailIp, visitor)).allowed &&
        hasRoom(scope, total, await countAttempt(total))
    );
}

async function giveBackMail(isCounted: boolean | undefined): Promise<void> {
    if (isCounted) {
        await giveBackAttempt(LimitName.AccountMailTotal, EVERYBODY);
    }
}

export const countAccountMail = createStep(
    'count-account-mail',
    async (kind: MessageKind, { container }) => {
        await requireRoom(
            container,
            kind,
            await countAttempt(LimitName.AccountMailTotal),
        );
        return new StepResponse(kind, true);
    },
    giveBackMail,
);

export const allowAccountMail = createStep(
    'allow-account-mail',
    async (kind: MessageKind, { container }) => {
        await requireSwitchedOn(kind);
        await requireRoom(
            container,
            kind,
            await countAttempt(LimitName.AccountMailTotal),
        );
        return new StepResponse(kind, true);
    },
    giveBackMail,
);
