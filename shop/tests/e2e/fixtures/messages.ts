import { fileURLToPath } from 'node:url';

import type { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { expect } from '@playwright/test';
import type { z } from 'zod';

import {
    type keptMessageSchema,
    readKept,
} from '../../../infra/local/mails/server.ts';

export type KeptMessage = z.infer<typeof keptMessageSchema>;

export interface WantedMessage {
    readonly channel: MessageChannel;
    readonly kind: string;
    readonly receiver: string;
}

const KEPT_FOLDER = fileURLToPath(
    new URL('../../../.local/messages/', import.meta.url),
);

const MESSAGE_TIME = 90_000;

export class KeptMessages {
    public async find({
        channel,
        kind,
        receiver,
    }: WantedMessage): Promise<readonly KeptMessage[]> {
        const kept = await readKept(KEPT_FOLDER);
        return kept.flatMap(({ message }) =>
            message?.channel === channel &&
            message.kind === kind &&
            message.receiver === receiver
                ? [message]
                : [],
        );
    }

    public async waitFor(wanted: WantedMessage): Promise<KeptMessage> {
        await expect
            .poll(async () => (await this.find(wanted)).length, {
                message: `${wanted.kind} by ${wanted.channel}`,
                timeout: MESSAGE_TIME,
            })
            .toBeGreaterThan(0);
        const [newest] = await this.find(wanted);
        if (newest === undefined) {
            throw new Error(`${wanted.kind} was removed again.`);
        }
        return newest;
    }
}
