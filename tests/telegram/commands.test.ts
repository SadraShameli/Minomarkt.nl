import { Modules } from '@medusajs/framework/utils';
import { Notice } from '@minomarkt/emails/chat/texts';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { COMMANDS } from '@minomarkt/medusa/src/telegram/command-list';
import { readParts } from '@minomarkt/medusa/src/telegram/commands/index';
import { readAsText } from '@minomarkt/medusa/src/telegram/read-as-text';
import { readCoupons } from '@minomarkt/medusa/src/workflows/customers/read/coupons';
import {
    STAFF_TABLE,
} from '@minomarkt/medusa/tests/modules/staff/access/staff-table';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FORUM_CHAT } from '../fakes/telegram/server.ts';
import {
    OWNER,
    soon,
    STAFF,
    startTelegramShop,
    type TelegramShop,
    toPerson,
} from './telegram-shop.ts';

const SECOND_OWNER = 1003;

const WENT_WRONG = [
    Notice.ButtonUnknown,
    Notice.Failed,
    Notice.ScreenFailed,
    Notice.TooMany,
];

let telegramShop: TelegramShop;

const staffOf = ({ scope }: TelegramShop['shop']) =>
    scope.resolve<StaffService>(STAFF_MODULE);

const readLines = (action: StaffAction, result: ActionResult) =>
    staffOf(telegramShop.shop).listActionLogs({ action, result });

function textNow(id: number): string {
    return telegramShop.telegram.messages.get(id)?.text ?? '';
}

beforeAll(async () => {
    telegramShop = await startTelegramShop();
});

afterAll(() => telegramShop.stop());

describe('the buttons', () => {
    it('start only what may start in Telegram', async () => {
        const { actions } = await readParts();
        const started = [...actions.values()].flatMap(
            ({ action }) => action ?? [],
        );
        expect(
            started.filter((action) => !STAFF_TABLE[action].isInTelegram),
        ).toEqual([]);
    });
});

describe('every command', () => {
    it.each(COMMANDS)('/$name answers the owner', async ({ name }) => {
        const { text } = await telegramShop.say(OWNER.id, `/${name}`);
        for (const fault of [...WENT_WRONG, Notice.NotAllowed]) {
            expect(text).not.toContain(fault);
        }
        await telegramShop.connect();
    });

    it.each(COMMANDS)(
        '/$name answers or refuses staff by its role',
        async ({ name, role }) => {
            const { text } = await telegramShop.say(STAFF.id, `/${name}`);
            if (role === Role.Owner) {
                expect(text).toContain(Notice.NotAllowed);
                return;
            }
            for (const fault of [...WENT_WRONG, Notice.NotAllowed]) {
                expect(text).not.toContain(fault);
            }
        },
    );

    it('stays private in a group', async () => {
        const answer = await telegramShop.say(STAFF.id, '/zoek', FORUM_CHAT);
        expect(answer).toMatchObject({
            isProtected: true,
            onlyFor: STAFF.id,
        });
    });

    it('refuses a person that the shop does not know', async () => {
        const { text } = await telegramShop.say(SECOND_OWNER, '/menu');
        expect(text).toContain('Jouw Telegram-ID');
    });
});

describe('a screen as text', () => {
    it.each(COMMANDS)('/$name, for its role', async ({ name, role }) => {
        const { owner, shop, staff, telegram } = telegramShop;
        const sent = telegram.messages.size;
        const read = (person: typeof owner) =>
            readAsText(shop.scope, {
                name,
                page: 1,
                person: toPerson(person),
                words: '',
            });
        expect(await read(owner)).not.toBe('');
        if (role === Role.Owner) {
            await expect(read(staff)).rejects.toThrow();
        } else {
            expect(await read(staff)).not.toBe('');
        }
        expect(telegram.messages.size).toBe(sent);
    });
});

describe('a question before the work', () => {
    it('scenario 5: does nothing after five minutes, and says so', async () => {
        const { press, say, shop } = telegramShop;
        const question = await say(OWNER.id, '/cache');
        const staff = staffOf(shop);
        const [asked] = await staff.listConfirmations(
            { action: StaffAction.SystemRefresh, used_at: null },
            { order: { expires_at: 'DESC' }, take: 1 },
        );
        await staff.updateConfirmations({
            expires_at: subMinutes(new Date(), 1),
            id: asked?.id ?? '',
        });
        await press(OWNER.id, question, '2:c:cc:');
        await soon(() =>
            expect(textNow(question.id)).toContain(
                'Deze bevestiging is verlopen.',
            ),
        );
        expect(
            await readLines(StaffAction.SystemRefresh, ActionResult.Expired),
        ).toHaveLength(1);
        expect(
            await readLines(StaffAction.SystemRefresh, ActionResult.Done),
        ).toEqual([]);
    });

    it('scenario 6: is not for another person in the group', async () => {
        const { press, say, telegram } = telegramShop;
        const staff = staffOf(telegramShop.shop);
        const other = await staff.createStaffMembers({
            email: 'tweede@example.test',
            name: 'Kim',
            role: Role.Owner,
            user_id: 'user_second_owner',
        });
        await staff.createStaffAccounts({
            staff_member_id: other.id,
            telegram_user_id: String(SECOND_OWNER),
        });
        const question = await say(OWNER.id, '/cache', FORUM_CHAT);
        const before = telegram.notices.length;
        await press(SECOND_OWNER, question, '2:c:cc:');
        await soon(() =>
            expect(telegram.notices.slice(before)).toContainEqual({
                text: Notice.NotAllowed,
                userId: SECOND_OWNER,
            }),
        );
        expect(
            await readLines(StaffAction.SystemRefresh, ActionResult.Done),
        ).toEqual([]);
    });
});

describe('a form', () => {
    const lengthOfCoupons = async () =>
        (await readCoupons(telegramShop.shop.scope)).total;

    it('scenario 8: goes on at the same question after a restart', async () => {
        const { say, shop } = telegramShop;
        await say(OWNER.id, '/coupon nieuw');
        expect((await say(OWNER.id, 'PROEF10')).text).toContain(
            'Hoeveel korting krijgen klanten?',
        );
        await shop.worker.stop();
        await shop.worker.start();
        expect((await say(OWNER.id, '10%')).text).toContain(
            'Hoe vaak mag de code worden gebruikt?',
        );
    });

    it.each(['stop', '/menu'])(
        'scenario 9: ends with "%s", and nothing was changed',
        async (words) => {
            const { say } = telegramShop;
            const before = await lengthOfCoupons();
            await say(OWNER.id, '/coupon nieuw');
            await say(OWNER.id, 'PROEF20');
            const { text } = await say(OWNER.id, words);
            expect(text).not.toContain('stap ');
            await say(OWNER.id, '/hulp');
            expect(await lengthOfCoupons()).toBe(before);
        },
    );
});

describe('an owner who became staff', () => {
    it('scenario 7: can no longer confirm an older question', async () => {
        const { owner, press, say, shop, telegram } = telegramShop;
        const { id: customerId } = await shop.scope
            .resolve(Modules.CUSTOMER)
            .createCustomers({
                email: 'punten@example.test',
                first_name: 'Verzonnen',
                has_account: true,
            });
        const question = await say(
            OWNER.id,
            `/punten ${customerId} 50 te laat klaar`,
        );
        expect(question.buttons.flat().map(({ text }) => text)).toContain(
            'Ja, boek 50 punten',
        );
        await staffOf(shop).updateStaffMembers({
            id: owner.staffId,
            role: Role.Staff,
        });
        const before = telegram.notices.length;
        await press(OWNER.id, question, '2:c:la:');
        await soon(() =>
            expect(telegram.notices.slice(before)).toContainEqual({
                text: Notice.NotAllowed,
                userId: OWNER.id,
            }),
        );
        expect(
            await readLines(StaffAction.PointsCorrect, ActionResult.Refused),
        ).not.toEqual([]);
        expect(
            await readLines(StaffAction.PointsCorrect, ActionResult.Done),
        ).toEqual([]);
    });
});
