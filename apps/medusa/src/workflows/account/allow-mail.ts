import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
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
    answer: LimitAnswer,
): Promise<void> {
    if (!(await hasRoom(scope, LimitName.AccountMailTotal, answer))) {
        throwProblem(ProblemCode.MailLimit, { period: MailLimitPeriod.Day });
    }
}

async function requireMonthRoom(
    scope: MedusaContainer,
    kind: MessageKind,
): Promise<void> {
    if (!(await hasMonthRoom(scope, kind))) {
        throwProblem(ProblemCode.MailLimit, { period: MailLimitPeriod.Month });
    }
}

export async function requireRoomForMail(
    scope: MedusaContainer,
    kind: MessageKind,
): Promise<void> {
    await requireSwitchedOn(kind);
    await requireMonthRoom(scope, kind);
    await requireRoom(scope, await isReached(LimitName.AccountMailTotal));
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
        await requireMonthRoom(container, kind);
        await requireRoom(
            container,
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
        await requireMonthRoom(container, kind);
        await requireRoom(
            container,
            await countAttempt(LimitName.AccountMailTotal),
        );
        return new StepResponse(kind, true);
    },
    giveBackMail,
);

export const mayMailThisMonth = createStep(
    'may-mail-this-month',
    async (kind: MessageKind, { container }) =>
        new StepResponse(await hasMonthRoom(container, kind)),
);
