import { Notice } from '@minomarkt/emails/chat/texts';
import { type Api, InputFile } from 'grammy';

import { connectBot, type Connection } from './connection.ts';
import { isRefused, reportFault } from './faults.ts';
import { type ScreenMessage, toMessage } from './screen.ts';

const EMPTY_FILE = 'verwijderd.txt';

export const DAYS_WITH_PERSONAL_DATA = 90;

export interface Forgotten {
    readonly done: number;
    readonly failed: number;
}

export interface OldMessage {
    readonly bot: string;
    readonly chat: string;
    readonly messageId: number;
}

const EMPTY_MESSAGE = toMessage({
    isPrivate: false,
    isProtected: true,
    sections: [{ lines: [Notice.PersonalDataGone] }],
    title: '',
});

async function orGone(work: () => Promise<unknown>): Promise<void> {
    try {
        await work();
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
    }
}

export function emptyText(
    api: Api,
    { chat, messageId }: OldMessage,
    { content }: ScreenMessage = EMPTY_MESSAGE,
): Promise<void> {
    const { text, ...look } = content;
    return orGone(() => api.editMessageText(chat, messageId, text, look));
}

export function emptyFile(
    api: Api,
    { chat, messageId }: OldMessage,
): Promise<void> {
    return orGone(() =>
        api.editMessageMedia(chat, messageId, {
            caption: Notice.PersonalDataGone,
            media: new InputFile(
                Buffer.from(Notice.PersonalDataGone),
                EMPTY_FILE,
            ),
            type: 'document',
        }),
    );
}

export async function forgetEach<Item>(
    items: readonly Item[],
    botOf: (item: Item) => string,
    forget: (item: Item, api: Api) => Promise<void>,
): Promise<Forgotten> {
    const connections = new Map<string, Connection | null>();
    let done = 0;
    for (const item of items) {
        const bot = botOf(item);
        try {
            if (!connections.has(bot)) {
                connections.set(bot, await connectBot(bot));
            }
            const connection = connections.get(bot);
            if (connection) {
                await forget(item, connection.api);
                done += 1;
            }
        } catch (error) {
            reportFault(error, bot);
        }
    }
    return { done, failed: items.length - done };
}
