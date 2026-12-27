import { randomUUID } from 'node:crypto';

import { readMode, ShopMode } from '@minomarkt/shared/mode';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { keepMessage, type KeptMessage } from '../kept-message.ts';
import {
    answerOf,
    type BrevoAnswer,
    type BrevoReading,
    type BrevoResponse,
    BrevoResult,
    ContactStanding,
} from './answers.ts';
import type { Brevo } from './client.ts';

const PRETEND_LIST = '1';
const PRETEND_TEMPLATE = 1;
const TAG = /[+@]/;

const ACCEPTED: BrevoResponse = { headers: null, status: 201 };

const FAULTS: Readonly<Record<string, BrevoResponse>> = {
    busy: { headers: new Headers({ 'retry-after': '60' }), status: 429 },
    broken: { headers: null, status: 500 },
    refused: { headers: null, status: 400 },
    silent: { headers: null, status: null },
};

const STANDINGS: Readonly<Record<string, ContactStanding>> = {
    subscribed: ContactStanding.Subscribed,
    unsubscribed: ContactStanding.Unsubscribed,
};

function nameOf(email: string): string {
    return email.trim().toLowerCase().split(TAG, 1)[0] ?? '';
}

function answerFor(email: string): BrevoAnswer {
    return answerOf(FAULTS[nameOf(email)] ?? ACCEPTED);
}

function readStanding(email: string): BrevoReading<ContactStanding> {
    const answer = answerFor(email);
    return answer.result === BrevoResult.Accepted
        ? {
              ok: true,
              value: STANDINGS[nameOf(email)] ?? ContactStanding.Unknown,
          }
        : { answer, ok: false };
}

async function keepLocally(
    message: Pick<KeptMessage, 'buttons' | 'kind' | 'receiver' | 'text'>,
    subject: string,
): Promise<void> {
    if (readMode() === ShopMode.Local) {
        await keepMessage(`brevo-${randomUUID()}`, {
            ...message,
            channel: MessageChannel.Email,
            html: null,
            subject,
        });
    }
}

export const pretendBrevo: Brevo = {
    canInvite: true,
    list: PRETEND_LIST,
    addToList: async ({ email }) => answerFor(email),
    findTemplates: async () => ({
        ok: true,
        value: [{ id: PRETEND_TEMPLATE, name: 'Pretend template' }],
    }),
    forget: async (email) => answerFor(email),
    invite: async ({ email }, confirmAddress) => {
        const answer = answerFor(email);
        if (answer.result !== BrevoResult.Accepted) {
            return answer;
        }
        await keepLocally(
            {
                buttons: [
                    {
                        address: confirmAddress,
                        text: 'Aanmelding bevestigen',
                    },
                ],
                kind: MessageKind.NewsletterConfirm,
                receiver: email,
                text: `Bevestig je aanmelding: ${confirmAddress}`,
            },
            'Bevestig je aanmelding voor onze nieuwsbrief',
        );
        return { ...answer, result: BrevoResult.Invited };
    },
    isInviteTemplate: async () => ({ ok: true, value: true }),
    readStanding: async (email) => readStanding(email),
    removeFromList: async (email) => answerFor(email),
    saveTemplate: async (id) => ({ ok: true, value: id ?? PRETEND_TEMPLATE }),
    updateContact: async ({ email, ...values }) => {
        const answer = answerFor(email);
        if (answer.result === BrevoResult.Accepted) {
            await keepLocally(
                {
                    buttons: [],
                    kind: 'brevo_contact',
                    receiver: email,
                    text: JSON.stringify(values),
                },
                'Gegevens bij Brevo bijgewerkt',
            );
        }
        return answer;
    },
};
