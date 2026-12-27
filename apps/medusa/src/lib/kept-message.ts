import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import type { MessageChannel } from '@minomarkt/shared/values/message-kinds';

const KEPT_FOLDER = resolve(__dirname, '../../../../.local/messages');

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
    await mkdir(KEPT_FOLDER, { mode: 0o700, recursive: true });
    await writeFile(
        join(KEPT_FOLDER, `${id}.json`),
        JSON.stringify(
            { ...message, keptAt: new Date().toISOString() },
            null,
            4,
        ),
        { mode: 0o600 },
    );
}
