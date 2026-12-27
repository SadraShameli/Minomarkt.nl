import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import { readEnvironment } from '~/environment';

export interface KeptMessage {
    readonly buttons: readonly {
        readonly address: string;
        readonly text: string;
    }[];
    readonly channel: MessageChannel;
    readonly html: string | null;
    readonly kind: string;
    readonly receiver: string;
    readonly subject: string;
    readonly text: string;
}

export async function keepMessage(
    id: string,
    message: KeptMessage,
): Promise<void> {
    const { MESSAGES_FOLDER: folder } = readEnvironment();
    if (folder === undefined) {
        throw new Error('MESSAGES_FOLDER is missing: no place for a message');
    }
    await mkdir(folder, { mode: 0o700, recursive: true });
    await writeFile(
        path.join(folder, `${id}.json`),
        JSON.stringify(
            { ...message, keptAt: new Date().toISOString() },
            null,
            4,
        ),
        { mode: 0o600 },
    );
}
