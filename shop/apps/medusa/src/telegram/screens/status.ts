import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import type { Line } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
    MessageState,
    ReportKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';

import { FinderJob } from '../../lib/listen.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import {
    BotConnection,
    type BotStatus,
} from '../../modules/system/status/chats.ts';
import {
    readStatus,
    type ShopHealth,
} from '../../modules/system/status/collect.ts';
import type { PrinterStatus } from '../../modules/system/status/printers.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';

const BETWEEN = ' · ';
const NOT_READ = `${Sign.Warning} Deze status is nu niet te lezen.`;

export const CONNECTION_TEXTS = {
    [BotConnection.Connected]: 'gekoppeld',
    [BotConnection.Disconnected]: 'controle nodig',
    [BotConnection.NoKey]: 'sleutel ontbreekt',
    [BotConnection.Off]: 'staat uit',
    [BotConnection.Unknown]: 'geen antwoord van Telegram',
} as const satisfies Readonly<Record<BotConnection, string>>;

const JOBS = [
    {
        job: FinderJob.OrderAlerts,
        kinds: [AlertKind.OrderDue, AlertKind.OrderOverdue],
        name: 'Keuken- en afhaalmeldingen',
    },
    {
        job: FinderJob.Reminders,
        kinds: [MessageKind.OrderReminder],
        name: 'Afhaalherinneringen',
    },
    {
        job: 'morning-report',
        kinds: [ReportKind.Morning],
        name: 'Ochtendrapport',
    },
    {
        job: 'evening-report',
        kinds: [ReportKind.Evening],
        name: 'Dagrapport',
    },
] as const;

export type LastSent = ReadonlyMap<string, string | null>;

function momentOrNot(moment: string | null): string {
    return moment === null ? 'nog niet vastgelegd' : shortMomentText(moment);
}

function botLine({ connection, id, lastUpdateAt, waiting }: BotStatus): Line {
    return [
        id,
        CONNECTION_TEXTS[connection],
        `laatste bericht ${momentOrNot(lastUpdateAt)}`,
        `wachtend: ${waiting ?? '?'}`,
    ].join(BETWEEN);
}

function printerLine({
    isOnline,
    lastSeenAt,
    name,
    uncertain,
    waiting,
}: PrinterStatus): Line {
    return `${isOnline ? Sign.On : Sign.Off} ${[
        name,
        isOnline ? 'online' : `offline, gezien ${momentOrNot(lastSeenAt)}`,
        `wachtend: ${waiting}`,
        ...(uncertain > 0 ? [`onzeker: ${uncertain}`] : []),
    ].join(BETWEEN)}`;
}

export function statusScreen(
    {
        jobs,
        printers,
        telegram,
    }: Pick<ShopHealth, 'jobs' | 'printers' | 'telegram'>,
    lastSent: LastSent,
): Screen {
    const lastGoodOf = (job: string) =>
        jobs.isRead
            ? momentOrNot(
                  jobs.content.find(({ name }) => name === job)?.lastGoodAt ??
                      null,
              )
            : 'status onbeschikbaar';
    const orEmpty = (lines: readonly Line[], empty: string) =>
        lines.length === 0 ? [`${Sign.Empty} ${empty}`] : lines;
    return {
        back: [
            toScreen(ScreenCode.Admin, ButtonText.Back),
            toScreen(
                ScreenCode.Status,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
            ),
        ],
        isPrivate: true,
        isProtected: false,
        rows: [
            [
                toScreen(ScreenCode.Printer, 'Bonprinter'),
                toScreen(ScreenCode.Log, 'Beheerlog'),
            ],
        ],
        sections: [
            {
                heading: 'Telegram',
                lines: telegram.isRead
                    ? orEmpty(
                          telegram.content.bots.map(botLine),
                          'Geen bot ingesteld.',
                      )
                    : [NOT_READ],
            },
            {
                heading: 'Laatste geslaagde geplande taken',
                lines: JOBS.map(({ job, name }) =>
                    [
                        name,
                        `uitgevoerd ${lastGoodOf(job)}`,
                        `verstuurd ${momentOrNot(lastSent.get(job) ?? null)}`,
                    ].join(BETWEEN),
                ),
            },
            {
                heading: 'Bonprinter',
                lines: printers.isRead
                    ? orEmpty(
                          printers.content.map(printerLine),
                          'Geen printer gekoppeld.',
                      )
                    : [NOT_READ],
            },
        ],
        sign: Sign.Settings,
        title: 'Systeemstatus',
    };
}

async function readLastSent(scope: MedusaContainer): Promise<LastSent> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    return new Map(
        await Promise.all(
            JOBS.map(async ({ job, kinds }) => {
                const [message] = await system.listMessages(
                    {
                        channel: { $ne: MessageChannel.Dashboard },
                        kind: [...kinds],
                        state: MessageState.Sent,
                    },
                    {
                        order: { sent_at: 'DESC' },
                        select: ['id', 'sent_at'],
                        take: 1,
                    },
                );
                const sentAt = message?.sent_at
                    ? new Date(message.sent_at).toISOString()
                    : null;
                return [job, sentAt] as const;
            }),
        ),
    );
}

async function open({ shop: { scope } }: ShopContext): Promise<Screen> {
    const [health, lastSent] = await Promise.all([
        readStatus(scope),
        readLastSent(scope),
    ]);
    return statusScreen(health, lastSent);
}

const part: TelegramPart = {
    screens: [{ code: ScreenCode.Status, open, role: Role.Owner }],
};

export default part;
