import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it } from 'vitest';

import { readProblem } from '../../../../src/lib/problem.ts';
import { isSameSecret } from '../../../../src/lib/same-secret.ts';
import {
    readTelegramPerson,
    requireTelegramPerson,
} from '../../../../src/modules/staff/access/telegram-person.ts';
import { STAFF_MODULE } from '../../../../src/modules/staff/index.ts';
import { TELEGRAM_MODULE } from '../../../../src/modules/telegram/index.ts';

const BOT = 'kitchen-1';
const KITCHEN = '-1000000000001';
const CLOSED = '-1000000000002';
const LINKED = '1001';
const STRANGER = '1002';

const PERSON = {
    email: 'invented@example.test',
    id: 'staff_invented',
    name: 'Invented Person',
    role: 'staff',
    secondStepDone: false,
    telegramNumbers: [LINKED],
    userId: 'user_invented',
};

let isPersonOn: boolean;
let scope: MedusaContainer;
let users: { id: string }[];

beforeEach(() => {
    isPersonOn = true;
    users = [{ id: 'user_invented' }];
    const modules: Readonly<Record<string, unknown>> = {
        [Modules.USER]: { listUsers: async () => users },
        [STAFF_MODULE]: {
            listStaffAccounts: async (wanted: { telegram_user_id: string }) =>
                wanted.telegram_user_id === LINKED
                    ? [{ staff_member_id: 'staff_invented' }]
                    : [],
            listStaffMembers: async (wanted: { id: string; on: boolean }) =>
                wanted.id === 'staff_invented' && wanted.on === isPersonOn
                    ? [
                          {
                              accounts: [{ telegram_user_id: LINKED }],
                              email: PERSON.email,
                              id: PERSON.id,
                              name: PERSON.name,
                              role: PERSON.role,
                              sessions_valid_after: null,
                              user_id: PERSON.userId,
                          },
                      ]
                    : [],
        },
        [TELEGRAM_MODULE]: {
            listTelegramChats: async (wanted: { bot: string; chat_id: string }) =>
                wanted.bot === BOT &&
                [KITCHEN, LINKED].includes(wanted.chat_id)
                    ? [{ id: 'tgchat_invented' }]
                    : [],
        },
    };
    scope = {
        resolve: (name: string) => modules[name],
    } as unknown as MedusaContainer;
});

describe('a person in Telegram', () => {
    it('is known when the account is linked and the chat is on', async () => {
        expect(await requireTelegramPerson(scope, KITCHEN, LINKED, BOT)).toEqual(
            PERSON,
        );
    });

    it.each([
        ['a linked account in a chat that is off', CLOSED, LINKED, 'chat_off'],
        ['a stranger in a chat that is on', KITCHEN, STRANGER, 'not_linked'],
        ['a stranger in an own chat', STRANGER, STRANGER, 'not_linked'],
    ])('is refused as %s', async (_name, chat, user, refusal) => {
        expect(await readTelegramPerson(scope, chat, user, BOT)).toEqual({
            person: null,
            refusal,
        });
        const error: unknown = await requireTelegramPerson(
            scope,
            chat,
            user,
            BOT,
        ).catch((thrown: unknown) => thrown);
        expect(readProblem(error)?.code).toBe(ProblemCode.NotAllowed);
    });

    it('is refused in a chat that is on for another bot', async () => {
        expect(
            await readTelegramPerson(scope, KITCHEN, LINKED, 'other-bot'),
        ).toEqual({ person: null, refusal: 'chat_off' });
    });

    it('is refused at the next message after being switched off', async () => {
        await requireTelegramPerson(scope, KITCHEN, LINKED, BOT);
        isPersonOn = false;
        expect(await readTelegramPerson(scope, KITCHEN, LINKED, BOT)).toEqual({
            person: null,
            refusal: 'not_linked',
        });
    });

    it('is refused when Medusa no longer has the user', async () => {
        users = [];
        expect(
            (await readTelegramPerson(scope, KITCHEN, LINKED, BOT)).refusal,
        ).toBe('not_linked');
    });
});

describe("Telegram's secret header", () => {
    it('counts only when it is the secret of the bot', () => {
        expect(isSameSecret('invented-secret', 'invented-secret')).toBe(true);
        expect(isSameSecret('invented-guess', 'invented-secret')).toBe(false);
        expect(isSameSecret(undefined, 'invented-secret')).toBe(false);
        expect(isSameSecret(undefined, null)).toBe(false);
    });
});
