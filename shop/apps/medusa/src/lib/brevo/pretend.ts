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

export const pretendBrevo: Brevo = {
    canInvite: true,
    list: PRETEND_LIST,
    addToList: async ({ email }) => answerFor(email),
    findTemplates: async () => ({
        ok: true,
        value: [{ id: PRETEND_TEMPLATE, name: 'Pretend template' }],
    }),
    forget: async (email) => answerFor(email),
    invite: async ({ email }) => {
        const answer = answerFor(email);
        return answer.result === BrevoResult.Accepted
            ? { ...answer, result: BrevoResult.Invited }
            : answer;
    },
    isInviteTemplate: async () => ({ ok: true, value: true }),
    readStanding: async (email) => readStanding(email),
    removeFromList: async (email) => answerFor(email),
    saveTemplate: async (id) => ({ ok: true, value: id ?? PRETEND_TEMPLATE }),
    updateContact: async ({ email }) => answerFor(email),
};
