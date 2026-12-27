import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    countAttempt,
    giveBackAttempt,
    isReached,
    type LimitAnswer,
} from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';

const EVERYBODY = '';

async function requireSwitchedOn(kind: MessageKind): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    const isMailOn = kinds[kind];
    if (!isMailOn) {
        throwProblem(ProblemCode.MessageOff, { kind });
    }
}

function requireRoom({ allowed }: LimitAnswer): void {
    if (!allowed) {
        throwProblem(ProblemCode.MailLimit, { period: MailLimitPeriod.Day });
    }
}

export async function requireRoomForMail(kind: MessageKind): Promise<void> {
    await requireSwitchedOn(kind);
    requireRoom(await isReached(LimitName.AccountMailTotal));
}

export async function mayMailNewAddress(visitor: string): Promise<boolean> {
    return (
        (await isReached(LimitName.RegisterIp, visitor)).allowed &&
        (await countAttempt(LimitName.NewAddressMailIp, visitor)).allowed &&
        (await countAttempt(LimitName.NewAddressMailTotal)).allowed
    );
}

async function giveBackMail(isCounted: boolean | undefined): Promise<void> {
    if (isCounted) {
        await giveBackAttempt(LimitName.AccountMailTotal, EVERYBODY);
    }
}

export const countAccountMail = createStep(
    'count-account-mail',
    async (kind: MessageKind) => {
        requireRoom(await countAttempt(LimitName.AccountMailTotal));
        return new StepResponse(kind, true);
    },
    giveBackMail,
);

export const allowAccountMail = createStep(
    'allow-account-mail',
    async (kind: MessageKind) => {
        await requireSwitchedOn(kind);
        requireRoom(await countAttempt(LimitName.AccountMailTotal));
        return new StepResponse(kind, true);
    },
    giveBackMail,
);
