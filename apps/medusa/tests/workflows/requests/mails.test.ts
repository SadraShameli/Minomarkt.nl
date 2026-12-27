import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { giveBackMails, planMails } from '~/workflows/requests/mails';

const { counts, state } = vi.hoisted(() => {
    const state: { isSilent: boolean; kinds: Record<string, boolean> } = {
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

async function plan(request: Parameters<typeof planMails>[0]) {
    const { queued, skipped } = await planMails(request);
    return { queued, skipped };
}

function totalCount(): number | undefined {
    return counts.get(`${LimitName.FormMailTotal}:everybody`);
}

beforeEach(() => {
    counts.clear();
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

    it('gives an address one receipt a day', async () => {
        await plan(contact);
        expect(await plan(contact)).toEqual({
            queued: ['shop_form_new'],
            skipped: ['form_receipt'],
        });
        expect(totalCount()).toBe(3);
    });

    it('stops after 30 mails on one day', async () => {
        for (let turn = 0; turn < 30; turn += 1) {
            await plan(catering);
        }
        expect(await plan(catering)).toEqual({
            queued: [],
            skipped: ['shop_form_new'],
        });
    });

    it('stops after 10 doubtful ones, and leaves the total alone', async () => {
        const doubtful = { ...catering, box: RequestBox.Doubtful };
        for (let turn = 0; turn < 10; turn += 1) {
            await plan(doubtful);
        }
        expect(await plan(doubtful)).toEqual({
            queued: [],
            skipped: ['shop_form_doubtful'],
        });
        expect(totalCount()).toBe(10);
    });

    it('sends nothing without a counter', async () => {
        state.isSilent = true;
        expect(await plan(contact)).toEqual({
            queued: [],
            skipped: ['shop_form_new', 'form_receipt'],
        });
    });

    it('gives the places back when the request is undone', async () => {
        const { counted } = await planMails(contact);
        await giveBackMails(counted);
        expect([...counts.values()]).toEqual([0, 0]);
    });
});
