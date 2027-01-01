import { MAILS_PER_MONTH } from '@minomarkt/shared/mail-month';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '~/lib/person-key';
import { readProblem } from '~/lib/problem';
import {
    readMessagesWay,
    readMessagesWays,
} from '~/workflows/messages/messages-way';
import {
    requireMailOn,
    requireUsableEmail,
} from '~/workflows/messages/require-mail';

import { makePretend, type Pretend } from './pretend-scope';
import {
    pretendEnvironment,
    pretendKey,
    pretendSettings,
} from './pretend-settings';

const { state } = vi.hoisted(() => {
    const state: { hasKey: boolean; settings: Record<string, unknown> } = {
        hasKey: true,
        settings: {},
    };
    return { state };
});

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey: async () => pretendKey(state.hasKey),
    readSettings: async (group: string) => state.settings[group],
}));

const EMAIL = 'anna@example.test';
const PHONE = '0600000012';

let shop: Pretend;

function block(): void {
    shop.blocked.add(personKeys({ email: EMAIL }).emailKey ?? '');
}

async function codeOf(asked: Promise<void>): Promise<string | undefined> {
    return asked.then(
        () => undefined,
        (error: unknown) => readProblem(error)?.code,
    );
}

beforeEach(() => {
    shop = makePretend();
    state.hasKey = true;
    state.settings = pretendSettings();
});

describe('the way a person gets messages', () => {
    it.each([
        ['an address', { email: EMAIL, phone: PHONE }, 'email'],
        ['no address', { email: null, phone: PHONE }, 'sms'],
        ['nothing', { email: null, phone: null }, null],
    ])('with %s', async (_, contact, way) => {
        expect(await readMessagesWay(shop.scope, contact)).toBe(way);
    });

    it('is no mail for a blocked address', async () => {
        block();
        const contact = { email: EMAIL, phone: PHONE };
        expect(await readMessagesWay(shop.scope, contact)).toBe('sms');
        state.hasKey = false;
        expect(await readMessagesWay(shop.scope, contact)).toBeNull();
    });

    it('is no mail while the month has no mails left', async () => {
        const contact = { email: EMAIL, phone: null };
        const kind = MessageKind.OrderConfirmed;
        shop.mailsOfMonth.push(
            ...Array.from({ length: MAILS_PER_MONTH - 1 }, () => ({ kind })),
        );
        expect(await readMessagesWay(shop.scope, contact)).toBe('email');
        shop.mailsOfMonth.push({ kind });
        expect(await readMessagesWay(shop.scope, contact)).toBeNull();
    });

    it('keeps the contacts of many orders apart', async () => {
        block();
        const contacts = [
            { email: EMAIL, phone: PHONE },
            { email: 'sam@example.test', phone: null },
            { email: EMAIL, phone: null },
        ];
        expect(await readMessagesWays(shop.scope, contacts)).toEqual([
            'sms',
            'email',
            null,
        ]);
        expect(await readMessagesWays(shop.scope, [])).toEqual([]);
    });

    it('is none without an address while SMS is off', async () => {
        state.hasKey = false;
        expect(
            await readMessagesWay(shop.scope, { email: null, phone: PHONE }),
        ).toBeNull();
    });
});

describe('a mail that must arrive', () => {
    it('needs an address that is there and not blocked', async () => {
        const ask = (email: string | null) =>
            codeOf(requireUsableEmail(shop.scope, email));
        expect(await ask(EMAIL)).toBeUndefined();
        expect(await ask(null)).toBe(ProblemCode.DetailsMissing);
        block();
        expect(await ask(EMAIL)).toBe(ProblemCode.DetailsMissing);
    });

    it('needs its switch on', async () => {
        const ask = () => codeOf(requireMailOn(MessageKind.PaymentLink));
        expect(await ask()).toBeUndefined();
        state.settings = pretendSettings({
            kinds: { [MessageKind.PaymentLink]: false },
        });
        expect(await ask()).toBe(ProblemCode.MessageOff);
    });
});
