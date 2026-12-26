import { ActionCode } from '@minomarkt/emails/chat/buttons';
import type { Section } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireRole } from '../../modules/staff/access/require-staff.ts';
import { telegramSetup } from '../../workflows/telegram/telegram-setup.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import {
    type BotReport,
    type ChatReport,
    ChatState,
    readSetupPlan,
    SetupFault,
    type SetupPlan,
} from '../setup.ts';

const FAULT_TEXTS = {
    [SetupFault.HeldBack]: 'mag vanaf dit testsysteem niet worden verbonden',
    [SetupFault.KeyMissing]: 'de sleutel ontbreekt of is niet te lezen',
    [SetupFault.KeyRefused]: 'Telegram weigert de sleutel',
    [SetupFault.NoAnswer]: 'Telegram gaf geen antwoord',
    [SetupFault.NoHttps]: 'het webadres begint niet met https',
    [SetupFault.Refused]: 'instellen mislukt',
    [SetupFault.SecretMissing]:
        'het geheim van de webhook ontbreekt, sla de instellingen opnieuw op',
} as const satisfies Readonly<Record<SetupFault, string>>;

const CHAT_TEXTS = {
    [ChatState.NoRights]:
        'bot mist beheerrecht ‘Topics beheren’, berichten zonder topic',
    [ChatState.NoTopics]: 'geen forum, berichten zonder topic',
    [ChatState.Ready]: 'forumtopics actief',
    [ChatState.Unreachable]: 'chat niet bereikbaar',
} as const satisfies Readonly<Record<ChatState, string>>;

function chatLine({ label, newTopics, state }: ChatReport): string {
    const made = newTopics > 0 ? ` (${newTopics} nieuw)` : '';
    return `${label}: ${CHAT_TEXTS[state]}${made}`;
}

function botSection({ bot, chats, fault }: BotReport): Section {
    return {
        heading: bot,
        lines: [
            fault === null
                ? `${Sign.Success} Verbinding en opdrachten vernieuwd`
                : `${Sign.Warning} Niet vernieuwd: ${FAULT_TEXTS[fault]}`,
            ...chats.map(chatLine),
        ],
    };
}

export function setupScreen(bots: readonly BotReport[]): Screen {
    const good = bots.filter(({ fault }) => fault === null).length;
    const isWhole = bots.length > 0 && good === bots.length;
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    `De botverbinding is vernieuwd voor ${good} van de ${bots.length} bots.`,
                    ...(isWhole
                        ? []
                        : ['Controleer ‘Instellingen’, tab Telegram.']),
                ],
            },
            ...bots.map(botSection),
        ],
        sign: Sign.Bot,
        title: 'Botverbinding',
    };
}

export function planScreen(plan: readonly SetupPlan[]): Screen {
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    plan.length === 0
                        ? 'Er is geen bot ingesteld.'
                        : 'Hiervan worden het webadres, de opdrachten en de onderwerpen vernieuwd. Er is nog niets gedaan.',
                ],
            },
            ...plan.map(({ address, bot, chats }) => ({
                heading: bot,
                lines: [
                    address,
                    `Chats: ${chats.join(', ') || 'geen'}`,
                ],
            })),
        ],
        sign: Sign.Bot,
        title: 'Botverbinding',
    };
}

async function connect({
    shop: { person, scope },
}: ShopContext): Promise<Screen> {
    const { result } = await telegramSetup(scope).run({
        input: { channel: Channel.Telegram, person },
    });
    return setupScreen(result.bots);
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.TelegramConnect,
            code: ActionCode.TelegramConnect,
            start: connect,
        },
    ],
    command: {
        name: 'webhook',
        open: async (context) => {
            const { person, scope } = context.shop;
            await requireRole(
                scope,
                person,
                StaffAction.TelegramConnect,
                Channel.Telegram,
            );
            return connect(context);
        },
        preview: async ({ shop: { scope } }) =>
            planScreen(await readSetupPlan(scope)),
    },
};

export default part;
