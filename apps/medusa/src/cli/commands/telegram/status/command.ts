import { shortMomentText } from '@minomarkt/emails/chat/texts';
import { defineCommand } from 'citty';

import { FORMAT_ARGS, type Row, ui } from '~/cli/ui';
import { NoInput, show } from '~/cli/work';
import {
    type BotStatus,
    type ChatStatus,
    readTelegramStatus,
} from '~/modules/system/status/chats';
import { CONNECTION_TEXTS } from '~/telegram/screens/status';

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

export const command = defineCommand({
    args: FORMAT_ARGS,
    meta: {
        description: 'Show the connection of every bot and chat',
        name: 'status',
    },
    run: ({ args }) =>
        show(args, {
            input: NoInput,
            run: async (scope) => {
                const { bots, chats } = await readTelegramStatus(scope);
                ui.rows(
                    [...bots.map(botRow), ...chats.map(chatRow)],
                    args.format,
                );
            },
        }),
});
