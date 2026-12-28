import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import type { MailOrSmsKind } from '../src/define.ts';
import { MESSAGES } from '../src/registry.ts';
import { type RenderedMail, renderMail } from '../src/render.tsx';
import { samples } from '../src/samples/index.ts';
import { shop } from './shop.ts';

export function sampleValues(kind: MailOrSmsKind, name?: string): unknown {
    const found = samples[kind]?.find(
        (sample) => name === undefined || sample.name === name,
    );
    if (!found) {
        throw new Error(`${kind} has no sample ${name ?? ''}`);
    }
    return found.values;
}

export function writtenMail(
    kind: MailOrSmsKind,
    name?: string,
): Promise<RenderedMail> {
    const message = MESSAGES.find(kind);
    if (message.channel !== MessageChannel.Email) {
        throw new Error(`${kind} is not a mail`);
    }
    return renderMail(message, sampleValues(kind, name), shop);
}
