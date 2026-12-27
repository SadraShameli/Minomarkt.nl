import type { MedusaContainer } from '@medusajs/framework/types';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { giveBackMails, planMails } from '~/workflows/requests/mails';

const { counts, state } = vi.hoisted(() => {
    const state: {
        hasMonthRoom: boolean;
        isSilent: boolean;
        kinds: Record<string, boolean>;
    } = {
        hasMonthRoom: true,
        isSilent: false,
        kinds: {},
    };
    return {
        counts: new Map<string, number>(),
        state,
    };
});

vi.mock('~/api/limits/count', () => ({
    countAttempt: async (name: LimitName, subject: string) => {
        if (state.isSilent) {
            return { allowed: false, waitSeconds: 60 };
        }
        const key = `${name}:${subject}`;
        const count = (counts.get(key) ?? 0) + 1;
        counts.set(key, count);
        return { allowed: count <= LIMITS[name].number, waitSeconds: 1 };
    },
    giveBackAttempt: async (name: LimitName, subject: string) => {
        const key = `${name}:${subject}`;
        counts.set(key, (counts.get(key) ?? 0) - 1);
    },
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({ kinds: state.kinds }),
}));
vi.mock('~/workflows/messages/tell-mail-limit', () => ({
    hasMonthRoom: async () => state.hasMonthRoom,
}));

const scope = {} as MedusaContainer;

const EMAIL = 'gast@example.test';
const contact = {
    box: RequestBox.Active,
    email: EMAIL,
    form: FormKind.Contact,
};
const catering = {
    box: RequestBox.Active,
    email: null,
    form: FormKind.Catering,
};
const newsletter = { ...contact, form: FormKind.Newsletter };

async function plan(request: Parameters<typeof planMails>[1]) {
    const { queued, skipped } = await planMails(scope, request);
    return { queued, skipped };
}

function totalCount(): number | undefined {
    return counts.get(`${LimitName.FormMailTotal}:everybody`);
}

beforeEach(() => {
    counts.clear();
    state.hasMonthRoom = true;
    state.isSilent = false;
    state.kinds = {
        form_receipt: true,
        shop_form_doubtful: true,
        shop_form_new: true,
        shop_form_newsletter: false,
    };
});

describe('the mails about a request', () => {
    it.each([
        ['contact', contact, ['shop_form_new', 'form_receipt']],
        ['catering', catering, ['shop_form_new']],
        [
            'doubtful contact',
            { ...contact, box: RequestBox.Doubtful },
            ['shop_form_doubtful'],
        ],
        ['spam', { ...contact, box: RequestBox.Spam }, []],
    ])('for %s', async (_name, request, queued) => {
        expect(await plan(request)).toEqual({ queued, skipped: [] });
    });

    it('takes no place in the total for a mail that is switched off', async () => {
        expect(await plan(newsletter)).toEqual({ queued: [], skipped: [] });
        expect(totalCount()).toBeUndefined();
        state.kinds.shop_form_newsletter = true;
        expect(await plan(newsletter)).toEqual({
            queued: ['shop_form_newsletter'],
            skipped: [],
        });
    });

    it.each([
        ['is doubtful', { ...contact, box: RequestBox.Doubtful }, true, true],
        ['comes while the receipt is off', contact, false, true],
        ['gets one', contact, true, false],
        ['has no address', catering, true, false],
        ['is a signup', newsletter, true, false],
        ['is spam', { ...contact, box: RequestBox.Spam }, true, false],
    ])(
        'knows of a request that %s whether its receipt is left out',
        async (_name, request, isOn, isLeftOut) => {
            state.kinds.form_receipt = isOn;
            const { isReceiptLeftOut } = await planMails(scope, request);
            expect(isReceiptLeftOut).toBe(isLeftOut);
        },
    );

    it('tells a limit as a limit, not as left out', async () => {
        state.hasMonthRoom = false;
        const { isReceiptLeftOut } = await planMails(scope, contact);
        expect(isReceiptLeftOut).toBe(false);
    });

    it('gives an address one receipt a day', async () => {
        await plan(contact);
        expect(await plan(contact)).toEqual({
            queued: ['shop_form_new'],
            skipped: ['form_receipt'],
        });
        expect(totalCount()).toBe(3);
    });

    it('stops after 10 mails on one day', async () => {
        for (let turn = 0; turn < 10; turn += 1) {
            await plan(catering);
        }
        expect(await plan(catering)).toEqual({
            queued: [],
            skipped: ['shop_form_new'],
        });
    });

    it('stops after 3 doubtful ones, and leaves the total alone', async () => {
        const doubtful = { ...catering, box: RequestBox.Doubtful };
        for (let turn = 0; turn < 3; turn += 1) {
            await plan(doubtful);
        }
        expect(await plan(doubtful)).toEqual({
            queued: [],
            skipped: ['shop_form_doubtful'],
        });
        expect(totalCount()).toBe(3);
    });

    it('sends nothing when the month is used up, and counts nothing', async () => {
        state.hasMonthRoom = false;
        expect(await plan(contact)).toEqual({
            queued: [],
            skipped: ['shop_form_new', 'form_receipt'],
        });
        expect(counts.size).toBe(0);
    });

    it('sends nothing without a counter', async () => {
        state.isSilent = true;
        expect(await plan(contact)).toEqual({
            queued: [],
            skipped: ['shop_form_new', 'form_receipt'],
        });
    });

    it('gives the places back when the request is undone', async () => {
        const { counted } = await planMails(scope, contact);
        await giveBackMails(counted);
        expect([...counts.values()]).toEqual([0, 0]);
    });
});
