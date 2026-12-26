import { randomUUID } from 'node:crypto';

import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../modules/staff/access/log.ts';
import { readBots } from '../../telegram/connection.ts';
import {
    type BotReport,
    setUpBot,
    SetupWork,
} from '../../telegram/setup.ts';
import { logAction, type LogActionInput } from '../access/log-action.ts';

export interface TelegramSetupInput {
    readonly bot?: string;
    readonly channel?: Channel;
    readonly person: StaffPerson | null;
    readonly work?: SetupWork;
}

export interface TelegramSetupResult {
    readonly bots: readonly BotReport[];
}

const setUpBots = createStep(
    'set-up-telegram-bots',
    async (
        { bot, work = SetupWork.Connection }: TelegramSetupInput,
        { container },
    ) => {
        const bots = (await readBots()).filter(
            ({ id }) => bot === undefined || id === bot,
        );
        const reports: BotReport[] = await Promise.all(
            bots.map((one) => setUpBot(container, one, work)),
        );
        return new StepResponse(reports);
    },
);

function logLineOf(
    { bot, channel = Channel.Dashboard, person, work }: TelegramSetupInput,
    reports: readonly BotReport[],
): LogActionInput {
    const isDone =
        reports.length > 0 && reports.every(({ fault }) => fault === null);
    return {
        action:
            work === SetupWork.Commands
                ? StaffAction.TelegramCommands
                : StaffAction.TelegramConnect,
        channel,
        details: { bot },
        key: `telegram-setup:${randomUUID()}`,
        person:
            person === null ? { kind: ActorKind.System } : actorOf(person),
        result: isDone ? ActionResult.Done : ActionResult.Failed,
        subject: null,
    };
}

export const telegramSetup = createWorkflow(
    'telegram-setup',
    (input: WorkflowData<TelegramSetupInput>) => {
        const bots = setUpBots(input);
        logAction(
            transform({ bots, input }, ({ bots, input }) =>
                logLineOf(input, bots),
            ),
        );
        return new WorkflowResponse(
            transform({ bots }, ({ bots }): TelegramSetupResult => ({ bots })),
        );
    },
);
