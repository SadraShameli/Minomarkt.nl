import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { expect } from '@playwright/test';
import { z } from 'zod';

const keptMessageSchema = z.object({
    buttons: z
        .array(z.object({ address: z.string(), text: z.string() }))
        .default([]),
    channel: z.enum(MessageChannel),
    html: z.string().nullable().default(null),
    keptAt: z.iso.datetime(),
    kind: z.string(),
    receiver: z.string(),
    subject: z.string().default(''),
    text: z.string(),
});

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

async function readMessage(file: string): Promise<KeptMessage | null> {
    const text = await readFile(path.join(KEPT_FOLDER, file), 'utf8');
    try {
        return keptMessageSchema.parse(JSON.parse(text));
    } catch {
        return null;
    }
}

async function readKept(): Promise<readonly KeptMessage[]> {
    const files = await readdir(KEPT_FOLDER).catch(() => []);
    const kept = await Promise.all(
        files.filter((file) => file.endsWith('.json')).map(readMessage),
    );
    return kept
        .filter((message) => message !== null)
        .toSorted((one, other) => other.keptAt.localeCompare(one.keptAt));
}

export class KeptMessages {
    public async find({
        channel,
        kind,
        receiver,
    }: WantedMessage): Promise<readonly KeptMessage[]> {
        return (await readKept()).filter(
            (message) =>
                message.channel === channel &&
                message.kind === kind &&
                message.receiver === receiver,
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
