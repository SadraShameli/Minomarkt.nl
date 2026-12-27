import type { MailOrSmsKind } from '@minomarkt/emails/define';
import { MESSAGES } from '@minomarkt/emails/registry';
import { samples } from '@minomarkt/emails/samples/index';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import type { ReactElement } from 'react';

const SHOP = {
    address: {
        city: 'Proefstad',
        postcode: '1000 SA',
        street: 'Bedachtplein 0',
    },
    dashboardUrl: 'https://dashboard.example.test',
    email: 'winkel@example.test',
    kvk: '00000000',
    logoUrl: null,
    name: 'Proefkeuken De Verzonnen Pan',
    phone: '+31200000090',
    siteUrl: 'https://winkel.example.test',
} as const;

export function previewOf(
    kind: MailOrSmsKind,
    name?: string,
): () => ReactElement {
    const message = MESSAGES.find(kind);
    const sample = samples[kind]?.find(
        (one) => name === undefined || one.name === name,
    );
    if (message.channel !== MessageChannel.Email || sample === undefined) {
        throw new Error(`${kind} is no mail with a sample.`);
    }
    return () => message.write(sample.values, SHOP).body;
}
