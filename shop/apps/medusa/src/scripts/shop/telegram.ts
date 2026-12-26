import type { MedusaContainer } from '@medusajs/framework/types';
import { shortMomentText } from '@minomarkt/emails/chat/texts';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import {
    type BotStatus,
    type ChatStatus,
    readTelegramStatus,
} from '../../modules/system/status/chats.ts';
import { COMMANDS } from '../../telegram/command-list.ts';
import { setupScreen } from '../../telegram/commands/webhook.ts';
import { toText } from '../../telegram/screen-text.ts';
import { CONNECTION_TEXTS } from '../../telegram/screens/status.ts';
import { readSetupPlan, SetupWork } from '../../telegram/setup.ts';
import { telegramSetup } from '../../workflows/telegram/telegram-setup.ts';
import {
    type CommandAnswer,
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
    type Row,
} from '../shop-runner/define-command.ts';

function momentOrNot(moment: string | null): string | null {
    return moment === null ? null : shortMomentText(moment);
}

function botRow({
    connection,
    id,
    lastError,
    lastUpdateAt,
    waiting,
}: BotStatus): Row {
    return {
        soort: 'bot',
        naam: id,
        stand: CONNECTION_TEXTS[connection],
        'laatste bericht': momentOrNot(lastUpdateAt),
        wacht: waiting,
        fout: lastError,
    };
}

function chatRow({ fault, label, lastSentAt, on }: ChatStatus): Row {
    return {
        soort: 'chat',
        naam: label,
        stand: on ? 'staat aan' : 'staat uit',
        'laatste bericht': momentOrNot(lastSentAt),
        wacht: null,
        fout: fault,
    };
}

async function setUp(
    { person, scope }: CommandContext,
    work: SetupWork,
): Promise<CommandAnswer> {
    const { result } = await telegramSetup(scope).run({
        input: { channel: Channel.System, person, work },
    });
    const text = toText({ ...setupScreen(result.bots), back: [] });
    if (
        result.bots.length === 0 ||
        result.bots.some(({ fault }) => fault !== null)
    ) {
        throw new Error(text);
    }
    return { lines: text.split('\n') };
}

async function showPlan(scope: MedusaContainer): Promise<CommandAnswer> {
    const plan = await readSetupPlan(scope);
    return {
        rows: plan.map(({ address, bot, chats }) => ({
            bot,
            webadres: address,
            opdrachten: COMMANDS.length,
            chats: chats.join(', ') || null,
        })),
    };
}

export default defineCommand({
    summary: 'Telegram',
    works: {
        commands: defineWork({
            action: StaffAction.TelegramCommands,
            changes: true,
            input: NoInput,
            run: (context) => setUp(context, SetupWork.Commands),
            summary: 'Vernieuwt de lijst met opdrachten in elke chat',
            test: ({ scope }) => showPlan(scope),
        }),
        connect: defineWork({
            action: StaffAction.TelegramConnect,
            changes: true,
            input: NoInput,
            run: (context) => setUp(context, SetupWork.Connection),
            summary:
                'Vernieuwt het webadres, de opdrachten en de onderwerpen van elke bot',
            test: ({ scope }) => showPlan(scope),
        }),
        status: defineWork({
            changes: false,
            input: NoInput,
            run: async ({ scope }) => {
                const { bots, chats } = await readTelegramStatus(scope);
                return { rows: [...bots.map(botRow), ...chats.map(chatRow)] };
            },
            summary: 'Toont de verbinding van elke bot en elke chat',
        }),
    },
});
