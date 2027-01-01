import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { Locale } from '@minomarkt/shared/values/locale';
import { SignupState } from '@minomarkt/shared/values/requests';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BrevoResult, ContactStanding } from '~/lib/brevo/answers';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { attemptSignup } from '~/workflows/newsletter/send-signup';
import { started } from '~/workflows/newsletter/states';

const { brevo, captureError, counts, state } = vi.hoisted(() => ({
    brevo: {
        addToList: vi.fn(),
        canInvite: true,
        invite: vi.fn(),
        list: '7',
        readStanding: vi.fn(),
    },
    captureError: vi.fn(),
    counts: new Map<string, number>(),
    state: { isOpen: true },
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/lib/brevo/client', () => ({
    openBrevo: async () => (state.isOpen ? brevo : null),
}));
vi.mock('~/lib/locks', () => ({
    SmallLock: { newsletter: (key: string) => `newsletter:${key}` },
    underSmallLock: (_scope: unknown, _lock: string, work: () => unknown) =>
        work(),
}));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://shop.example.test' }),
}));
vi.mock('~/api/limits/count', () => ({
    countAttempt: async (name: LimitName, subject: string) => {
        const key = `${name}:${subject}`;
        const count = (counts.get(key) ?? 0) + 1;
        counts.set(key, count);
        return { allowed: count <= LIMITS[name].number, waitSeconds: 0 };
    },
    giveBackAttempt: async (name: LimitName, subject: string) => {
        const key = `${name}:${subject}`;
        counts.set(key, (counts.get(key) ?? 0) - 1);
    },
    isReached: async (name: LimitName, subject: string) => ({
        allowed: (counts.get(`${name}:${subject}`) ?? 0) < LIMITS[name].number,
        waitSeconds: 0,
    }),
}));

const NOW = new Date('2027-01-09T12:00:00.000Z');
const TOTAL = `${LimitName.NewsletterInviteTotal}:everybody`;

type Row = ReturnType<typeof started> & {
    contact: string;
    email_key: string;
    id: string;
    language?: Locale;
    request_id: string | null;
};

let rows: Row[];
let isInInbox: boolean;
let language: Locale;
let confirmed: string[];

const people = {
    listCustomerProfiles: async (wanted: { confirmed_email: string }) =>
        confirmed.includes(wanted.confirmed_email) ? [{ id: 'cusprof_1' }] : [],
    listNewsletterSignups: async ({ id }: { id: string }) =>
        rows.filter((row) => row.id === id),
    deleteMessageRefusals: async () => undefined,
    listMessageRefusals: async () => [],
    makeLink: vi.fn(async () => ({ code: 'invented', id: 'link_1' })),
    updateNewsletterSignups: async ({ id, ...values }: Partial<Row>) => {
        rows = rows.map((row) => (row.id === id ? { ...row, ...values } : row));
    },
};
const requests = {
    listFormRequests: async () =>
        isInInbox ? [{ id: 'formreq_1', language }] : [],
};
const scope = {
    resolve: (name: string) => {
        if (name === Modules.CUSTOMER) {
            return { listCustomers: async () => [] };
        }
        return name === PEOPLE_MODULE ? people : requests;
    },
} as unknown as MedusaContainer;

function add(number: number, changes: Partial<Row> = {}): string {
    const id = `signup_${number}`;
    rows.push({
        ...started(NOW),
        contact: `gast-${number}@example.test`,
        email_key: `key_${number}`,
        id,
        request_id: 'formreq_1',
        ...changes,
    });
    return id;
}

function answer(result: BrevoResult, status: number | null = 201) {
    return { result, status, waitSeconds: null };
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    rows = [];
    isInInbox = true;
    language = Locale.Dutch;
    confirmed = [];
    state.isOpen = true;
    brevo.canInvite = true;
    counts.clear();
    captureError.mockClear();
    people.makeLink.mockClear();
    brevo.addToList.mockReset().mockResolvedValue(answer(BrevoResult.Accepted));
    brevo.invite.mockReset().mockResolvedValue(answer(BrevoResult.Invited));
    brevo.readStanding
        .mockReset()
        .mockResolvedValue({ ok: true, value: ContactStanding.Unknown });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('sending a signup', () => {
    it('lets Brevo send one mail with the way back, also when started twice', async () => {
        const id = add(1);
        expect(await attemptSignup(scope, id)).toBe(SignupState.Confirming);
        expect(await attemptSignup(scope, id)).toBe(SignupState.Confirming);
        expect(brevo.invite).toHaveBeenCalledOnce();
        expect(brevo.invite).toHaveBeenCalledWith(
            { email: 'gast-1@example.test' },
            'https://shop.example.test/nieuwsbrief/bevestigd/?code=invented',
            Locale.Dutch,
        );
    });

    it('asks and leads back in the language of the form', async () => {
        language = Locale.Turkish;
        await attemptSignup(scope, add(1));
        expect(brevo.invite).toHaveBeenCalledWith(
            { email: 'gast-1@example.test' },
            'https://shop.example.test/tr/bulten/onaylandi/?code=invented',
            Locale.Turkish,
        );
    });

    it('keeps the language of the account action on retry', async () => {
        const id = add(1, { language: Locale.Turkish, request_id: null });
        await attemptSignup(scope, id, true);
        expect(brevo.invite).toHaveBeenCalledWith(
            { email: 'gast-1@example.test' },
            'https://shop.example.test/tr/bulten/onaylandi/?code=invented',
            Locale.Turkish,
        );
    });

    it('sends nothing to someone on the list', async () => {
        brevo.readStanding.mockResolvedValue({
            ok: true,
            value: ContactStanding.Subscribed,
        });
        expect(await attemptSignup(scope, add(1))).toBe(SignupState.Accepted);
        expect(brevo.invite).not.toHaveBeenCalled();
    });

    it('adds a confirmed address at once, only from the account', async () => {
        confirmed = ['gast-1@example.test', 'gast-2@example.test'];
        await attemptSignup(scope, add(1));
        expect(brevo.addToList).not.toHaveBeenCalled();
        expect(await attemptSignup(scope, add(2, { request_id: null }))).toBe(
            SignupState.Accepted,
        );
        expect(brevo.addToList).toHaveBeenCalledOnce();
    });

    it('asks somebody who unsubscribed before for a click', async () => {
        confirmed = ['gast-1@example.test'];
        brevo.readStanding.mockResolvedValue({
            ok: true,
            value: ContactStanding.Unsubscribed,
        });
        expect(await attemptSignup(scope, add(1, { request_id: null }))).toBe(
            SignupState.Confirming,
        );
    });

    it.each([
        ['is not set up', () => (state.isOpen = false)],
        ['is off or has no template', () => (brevo.canInvite = false)],
        ['is full for today', () => counts.set(TOTAL, 100)],
    ])('waits without an attempt when Brevo %s', async (_name, prepare) => {
        prepare();
        expect(await attemptSignup(scope, add(1))).toBe(SignupState.Pending);
        expect(rows[0]).toMatchObject({
            attempts: 0,
            next_attempt_at: new Date(NOW.getTime() + 600_000),
        });
        expect(brevo.readStanding).not.toHaveBeenCalled();
    });

    it('sends 100 of 101 signups on one day, and the last one later', async () => {
        const ids = Array.from({ length: 101 }, (_, index) => add(index));
        for (const id of ids) {
            await attemptSignup(scope, id);
        }
        expect(brevo.invite).toHaveBeenCalledTimes(100);
        expect(rows.at(-1)).toMatchObject({
            attempts: 0,
            state: SignupState.Pending,
        });
    });

    it('sends an address no fourth mail on one day', async () => {
        for (let turn = 0; turn < 4; turn += 1) {
            const id = add(turn, { contact: 'gast@example.test' });
            expect(await attemptSignup(scope, id)).toBe(SignupState.Confirming);
        }
        expect(brevo.invite).toHaveBeenCalledTimes(3);
    });

    it('tries again after a fault, without using up the mails of the day', async () => {
        brevo.invite.mockResolvedValue(answer(BrevoResult.TryAgain, 500));
        const id = add(1);
        for (const minutes of [1, 2, 4, 8, 16]) {
            expect(await attemptSignup(scope, id)).toBe(SignupState.Pending);
            vi.setSystemTime(Date.now() + minutes * 60_000);
        }
        expect(await attemptSignup(scope, id)).toBe(SignupState.Failed);
        expect(counts.get(TOTAL)).toBe(0);
        expect(captureError).toHaveBeenCalledOnce();
        expect(String(captureError.mock.calls[0]?.[0])).not.toContain('@');
    });

    it('counts a mail that may have gone out, and stops after three', async () => {
        brevo.invite.mockResolvedValue(answer(BrevoResult.TryAgain, null));
        const id = add(1);
        for (const minutes of [1, 2, 4]) {
            expect(await attemptSignup(scope, id)).toBe(SignupState.Pending);
            vi.setSystemTime(Date.now() + minutes * 60_000);
        }
        expect(counts.get(TOTAL)).toBe(3);
        expect(await attemptSignup(scope, id)).toBe(SignupState.Confirming);
        expect(brevo.invite).toHaveBeenCalledTimes(3);
    });

    it('takes a signup again after a crash in processing', async () => {
        const id = add(1, {
            attempts: 1,
            list: '7',
            next_attempt_at: new Date(NOW.getTime() + 60_000),
            state: SignupState.Processing,
        });
        expect(await attemptSignup(scope, id)).toBe(SignupState.Processing);
        vi.setSystemTime(NOW.getTime() + 60_000);
        expect(await attemptSignup(scope, id)).toBe(SignupState.Confirming);
    });

    it('fails when the list was changed after the first attempt', async () => {
        const id = add(1, { attempts: 1, list: '6' });
        expect(await attemptSignup(scope, id)).toBe(SignupState.Failed);
        expect(brevo.readStanding).not.toHaveBeenCalled();
    });

    it('starts a failed one again only when staff ask for it', async () => {
        const id = add(1, {
            attempts: 6,
            list: '6',
            next_attempt_at: null,
            state: SignupState.Failed,
        });
        expect(await attemptSignup(scope, id)).toBe(SignupState.Failed);
        expect(brevo.invite).not.toHaveBeenCalled();
        expect(await attemptSignup(scope, id, true)).toBe(
            SignupState.Confirming,
        );
        expect(rows[0]).toMatchObject({ attempts: 1, list: '7' });
        expect(await attemptSignup(scope, id, true)).toBe(
            SignupState.Confirming,
        );
        expect(brevo.invite).toHaveBeenCalledOnce();
    });

    it('stops when the request left the inbox', async () => {
        isInInbox = false;
        expect(await attemptSignup(scope, add(1))).toBe(SignupState.Cancelled);
    });
});
