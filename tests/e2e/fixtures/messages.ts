import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { expect } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from './settings.ts';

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

const KEPT_FOLDER = readSetting('MESSAGES_FOLDER');

const MESSAGE_TIME = 90_000;

async function readMessage(file: string): Promise<KeptMessage | null> {
    const text = await readFile(path.join(KEPT_FOLDER, file), 'utf8');
    try {
        return keptMessageSchema.parse(JSON.parse(text));
    } catch {
        return null;
    }
}

const byFile = new Map<string, KeptMessage>();

async function readKept(): Promise<readonly KeptMessage[]> {
    const files = (
        await readdir(KEPT_FOLDER).catch((error: unknown) => {
            if (
                error instanceof Error &&
                'code' in error &&
                error.code === 'ENOENT'
            ) {
                return [];
            }
            throw error;
        })
    ).filter((name) => name.endsWith('.json'));
    await Promise.all(
        files
            .filter((file) => !byFile.has(file))
            .map(async (file) => {
                const message = await readMessage(file);
                if (message) {
                    byFile.set(file, message);
                }
            }),
    );
    return files.flatMap((file) => byFile.get(file) ?? []);
}

export class KeptMessages {
    public async find({
        channel,
        kind,
        receiver,
    }: WantedMessage): Promise<readonly KeptMessage[]> {
        return (await readKept())
            .filter(
                (message) =>
                    message.channel === channel &&
                    message.kind === kind &&
                    message.receiver === receiver,
            )
            .toSorted((one, other) => other.keptAt.localeCompare(one.keptAt));
    }

    public async waitFor(wanted: WantedMessage): Promise<KeptMessage> {
        const found: KeptMessage[] = [];
        await expect
            .poll(
                async () => {
                    const [message] = await this.find(wanted);
                    if (message) {
                        found.push(message);
                    }
                    return found.length;
                },
                {
                    message: `${wanted.kind} by ${wanted.channel}`,
                    timeout: MESSAGE_TIME,
                },
            )
            .toBeGreaterThan(0);
        const [newest] = found;
        if (newest === undefined) {
            throw new Error(`No message for ${wanted.kind}`);
        }
        return newest;
    }
}
