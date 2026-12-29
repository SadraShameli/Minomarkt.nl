import { ProblemCode } from '@minomarkt/shared/problems';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { FormKind, SignupState } from '@minomarkt/shared/values/requests';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    submitRequest,
    submitWithoutScripts,
} from '~/features/requests/send-request';
import { outcomeOf } from '~/features/requests/texts';

const { checkHuman, page, sendRequest, signUpForNewsletter } = vi.hoisted(
    () => ({
        checkHuman: vi.fn(),
        page: { address: '' },
        sendRequest: vi.fn(),
        signUpForNewsletter: vi.fn(),
    }),
);

vi.mock('next/headers', () => ({
    headers: async () => new Headers({ referer: page.address }),
}));
vi.mock('~/server/shop', () => ({ sendRequest, signUpForNewsletter }));
vi.mock('~/server/human-check', () => ({
    checkHuman,
    HumanState: { NotAsked: 'not-asked', Passed: 'passed' },
}));

const ANSWERS = {
    email: 'gast@example.test',
    message: 'Zijn jullie maandag open?',
    name: 'Verzonnen Gast',
};

const contact = {
    answers: ANSWERS,
    form: FormKind.Contact,
    proof: 'proof',
    trap: '',
};

const noted = { answer: null, answers: {} };

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    page.address = 'https://shop.example.test/contact/?bron=mail';
    sendRequest.mockResolvedValue({ received: true });
    checkHuman.mockResolvedValue('passed');
    signUpForNewsletter.mockResolvedValue({ state: SignupState.Confirming });
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

const t = translatorIn(Locale.Dutch, 'requests');

describe('sending a request', () => {
    it('passes it on with the page, without its question part', async () => {
        expect(await submitRequest(contact)).toEqual({ received: true });
        const { proof, ...filled } = contact;
        expect(checkHuman).toHaveBeenCalledWith(proof, FormKind.Contact);
        expect(sendRequest).toHaveBeenCalledWith({
            ...filled,
            isProven: true,
            page: '/contact/',
        });
    });

    it('passes on one that the captcha did not prove, unproven', async () => {
        checkHuman.mockResolvedValue('unreachable');
        await submitRequest(contact);
        expect(sendRequest).toHaveBeenCalledWith(
            expect.objectContaining({ isProven: false }),
        );
    });

    it('sends nothing with a mistake in it', async () => {
        const answer = await submitRequest({
            ...contact,
            answers: { ...ANSWERS, email: 'gast' },
        });
        expect(answer).toMatchObject({ code: ProblemCode.DetailsMissing });
        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('signs up for the newsletter at its own address', async () => {
        await submitRequest({
            answers: { email: ANSWERS.email },
            form: FormKind.Newsletter,
            proof: null,
            trap: '',
        });
        expect(signUpForNewsletter).toHaveBeenCalledOnce();
        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('works from a plain form, and gives back what was typed', async () => {
        const data = new FormData();
        data.set('form', FormKind.Contact);
        data.set('mino_website', 'filled');
        for (const [name, value] of Object.entries(ANSWERS)) {
            data.set(name, value);
        }
        expect(await submitWithoutScripts(noted, data)).toEqual({
            answer: { received: true },
            answers: ANSWERS,
        });
        expect(sendRequest).toHaveBeenCalledWith(
            expect.objectContaining({ trap: 'filled' }),
        );
    });
});

describe('the text after sending', () => {
    function textsFor(answers: Record<string, string>) {
        return submitRequest({
            answers,
            form: FormKind.Catering,
            proof: null,
            trap: '',
        }).then((answer) => outcomeOf(FormKind.Catering, answers, answer, t));
    }

    it('names each mistake of the catering form', async () => {
        expect(
            await textsFor({
                date: '31/04/2027',
                people: '0',
                phone: '06',
                wishes: 'a'.repeat(5001),
            }),
        ).toEqual({
            kind: 'faults',
            texts: {
                date: 'Vul een datum in als dd/mm/jjjj.',
                name: 'Naam is een verplicht veld.',
                people: 'Vul een getal vanaf 1 in.',
                phone: 'Vul een geldig telefoonnummer in.',
                wishes: 'Gebruik maximaal 5000 tekens.',
            },
        });
    });

    it.each(LOCALES)('names a field that is missing in %s', async (locale) => {
        const words = translatorIn(locale, 'requests');
        const answer = await submitRequest({
            answers: {},
            form: FormKind.Contact,
            proof: null,
            trap: '',
        });
        expect(outcomeOf(FormKind.Contact, {}, answer, words)).toMatchObject({
            texts: {
                message: words('faults.required', {
                    field: words('fields.message'),
                }),
            },
        });
    });

    it('asks for the usual way of writing a date', async () => {
        expect(await textsFor({ date: '2027-05-12' })).toMatchObject({
            texts: { date: 'Vul een datum in als dd/mm/jjjj.' },
        });
    });

    it('asks for tomorrow or later when the date is today', async () => {
        expect(await textsFor({ date: '09/01/2027' })).toMatchObject({
            texts: { date: 'Kies een datum vanaf morgen.' },
        });
    });

    it.each([
        [{ state: SignupState.Confirming }, { kind: 'sent' }],
        [{ state: SignupState.Pending }, { kind: 'waiting' }],
        [
            { state: SignupState.Failed },
            {
                kind: 'refused',
                text: 'Aanmelden is niet gelukt. Probeer het later opnieuw.',
            },
        ],
        [
            { code: ProblemCode.Busy, values: {} } as const,
            { kind: 'refused', text: t('refused.notSent') },
        ],
        [
            {
                code: ProblemCode.TooManyAttempts,
                values: { limit: 'site_form', waitSeconds: 60 },
            } as const,
            {
                kind: 'refused',
                text: 'Te veel aanvragen. Probeer het later opnieuw.',
            },
        ],
    ])('after %j is %j', (answer, outcome) => {
        expect(outcomeOf(FormKind.Newsletter, {}, answer, t)).toEqual(outcome);
    });

    it('says when a mail comes later', () => {
        expect(t('thanks.waiting')).toContain(
            'Op een drukke dag is dat morgen.',
        );
    });
});
