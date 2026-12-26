import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { expect } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from './settings.ts';

const keptMessage = z.object({
    channel: z.enum(MessageChannel),
    kind: z.string(),
    links: z.array(z.url()),
    receiver: z.string(),
    sentAt: z.iso.datetime(),
    subject: z.string(),
    text: z.string(),
});

export type KeptMessage = z.infer<typeof keptMessage>;

export interface WantedMessage {
    readonly channel: MessageChannel;
    readonly kind: string;
    readonly receiver: string;
}

const MESSAGE_TIME = 90_000;

export class KeptMessages {
    public async find({
        channel,
        kind,
        receiver,
    }: WantedMessage): Promise<readonly KeptMessage[]> {
        const address = new URL(
            '/kept',
            `http://localhost:${readSetting('MAILS_PORT')}`,
        );
        address.search = new URLSearchParams({
            channel,
            kind,
            receiver,
        }).toString();
        const response = await fetch(address);
        if (!response.ok) {
            throw new Error(
                `The page with messages answers ${response.status}. Start it with "bun run mails".`,
            );
        }
        return z.array(keptMessage).parse(await response.json());
    }

    public async waitFor(wanted: WantedMessage): Promise<KeptMessage> {
        let newest: KeptMessage | undefined;
        await expect
            .poll(
                async () => {
                    newest = (await this.find(wanted)).at(-1);
                    return newest !== undefined;
                },
                {
                    message: `${wanted.kind} by ${wanted.channel}`,
                    timeout: MESSAGE_TIME,
                },
            )
            .toBe(true);
        if (newest === undefined) {
            throw new Error(`${wanted.kind} did not come.`);
        }
        return newest;
    }
}
