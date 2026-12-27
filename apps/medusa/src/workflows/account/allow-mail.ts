import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { dayOf } from '@minomarkt/shared/dates';
import { LimitName } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import {
    AlertKind,
    type MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    countAttempt,
    giveBackAttempt,
    isReached,
    type LimitAnswer,
} from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';

const EVERYBODY = '';

type MailTotal =
    | typeof LimitName.AccountMailTotal
    | typeof LimitName.NewAddressMailTotal;

async function requireSwitchedOn(kind: MessageKind): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    const isMailOn = kinds[kind];
    if (!isMailOn) {
        throwProblem(ProblemCode.MessageOff, { kind });
    }
}

async function tellReached(
    scope: MedusaContainer,
    limit: MailTotal,
): Promise<void> {
    try {
        const { result } = await raiseAlertAlone(scope).run({
            input: {
                kind: AlertKind.MailLimitReached,
                subject: { id: `${limit}:${dayOf(new Date())}`, type: 'limit' },
                values: { limit },
            },
        });
        if (result.ids.length > 0) {
            captureError(new Error(`The limit ${limit} of a day is reached`));
        }
    } catch (error) {
        captureError(error);
    }
}

async function hasRoom(
    scope: MedusaContainer,
    limit: MailTotal,
    { allowed, isUncounted }: LimitAnswer,
): Promise<boolean> {
    if (!allowed && !isUncounted) {
        await tellReached(scope, limit);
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

export async function requireRoomForMail(
    scope: MedusaContainer,
    kind: MessageKind,
): Promise<void> {
    await requireSwitchedOn(kind);
    await requireRoom(scope, await isReached(LimitName.AccountMailTotal));
}

export async function mayMailNewAddress(
    scope: MedusaContainer,
    visitor: string,
): Promise<boolean> {
    const total = LimitName.NewAddressMailTotal;
    return (
        (await isReached(LimitName.RegisterIp, visitor)).allowed &&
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
            await countAttempt(LimitName.AccountMailTotal),
        );
        return new StepResponse(kind, true);
    },
    giveBackMail,
);
