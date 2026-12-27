import { type MailMessage, MESSAGES, type SmsMessage } from '@minomarkt/emails';
import { samples } from '@minomarkt/emails/samples/index';
import type { Sample } from '@minomarkt/emails/samples/sample';

export interface Listed<Message> {
    readonly message: Message;
    readonly number: string;
    readonly sample: Sample;
}

export function listAll(): Listed<MailMessage | SmsMessage>[] {
    const all = MESSAGES.entries.flatMap((message) => {
        const own = samples[message.kind] ?? [];
        if (own.length === 0) {
            throw new Error(`${message.kind} heeft geen verzonnen gegevens.`);
        }
        return own.map((sample) => ({ message, sample }));
    });
    const width = String(all.length).length;
    return all.map((entry, index) => ({
        ...entry,
        number: String(index + 1).padStart(width, '0'),
    }));
}
