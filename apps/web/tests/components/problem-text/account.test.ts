import { LimitName } from '@minomarkt/shared/limits';
import type { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    AccountMoment,
    accountProblemText as textOfProblem,
} from '~/components/problem-text/account';

const dutch = translatorIn(Locale.Dutch, 'problems.account');

function accountProblemText(problem: ShopProblem, moment: AccountMoment) {
    return textOfProblem(dutch, problem, moment);
}

const PASSWORD_LINK =
    'Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan.';
const LATER = 'Te veel aanvragen. Probeer het later opnieuw.';
const NO_LINK_TODAY =
    'We kunnen je vandaag geen inloglink mailen. Log in met je wachtwoord of met Google, of probeer het morgen opnieuw.';
const HARDLY_TODAY =
    'We kunnen vandaag bijna geen e-mails voor accounts versturen. Komt er geen e-mail, probeer het dan morgen opnieuw.';
const NOTHING_TODAY =
    'We kunnen vandaag geen e-mails voor accounts versturen. Probeer het morgen opnieuw.';

const TEXTS: readonly [ShopProblem, AccountMoment, string][] = [
    [
        { code: 'link_used', values: {} },
        AccountMoment.SetPassword,
        PASSWORD_LINK,
    ],
    [
        { code: 'link_expired', values: {} },
        AccountMoment.SetPassword,
        PASSWORD_LINK,
    ],
    [
        { code: 'link_unknown', values: {} },
        AccountMoment.SetPassword,
        PASSWORD_LINK,
    ],
    [
        { code: 'sign_in_failed', values: {} },
        AccountMoment.SignIn,
        'Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google.',
    ],
    [
        { code: 'wrong_password', values: {} },
        AccountMoment.EmailChange,
        'Dit wachtwoord klopt niet. Probeer het opnieuw.',
    ],
    [
        { code: 'password_too_short', values: { minimum: 8 } },
        AccountMoment.SetPassword,
        'Gebruik minimaal 8 tekens.',
    ],
    [
        { code: 'address_in_use', values: {} },
        AccountMoment.EmailChange,
        'Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.',
    ],
    [
        { code: 'google_in_use', values: {} },
        AccountMoment.Google,
        'Dit Google-account hoort al bij een ander account.',
    ],
    [
        { code: 'google_unconfirmed', values: {} },
        AccountMoment.Google,
        'Google heeft geen geverifieerd e-mailadres doorgegeven.',
    ],
    [
        { code: 'second_step_needed', values: {} },
        AccountMoment.SignIn,
        'Log in op het adres voor medewerkers.',
    ],
    [
        { code: 'mail_limit', values: { period: 'day' } },
        AccountMoment.SignIn,
        NO_LINK_TODAY,
    ],
    [
        {
            code: 'message_off',
            values: { kind: MessageKind.SignInLink },
        },
        AccountMoment.SignIn,
        'We kunnen nu geen inloglink mailen. Log in met je wachtwoord of met Google.',
    ],
    [
        { code: 'postcode_invalid', values: {} },
        AccountMoment.SignIn,
        'Ongeldige postcode.',
    ],
    [
        { code: 'postcode_unknown', values: {} },
        AccountMoment.SignIn,
        'Adres niet gevonden.',
    ],
    [
        { code: 'postcode_unavailable', values: {} },
        AccountMoment.SignIn,
        'Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.',
    ],
];

const OWN_CODES: readonly ProblemCode[] = [
    'link_used',
    'link_expired',
    'link_unknown',
    'sign_in_failed',
    'wrong_password',
    'password_too_short',
    'address_in_use',
    'google_in_use',
    'google_unconfirmed',
    'second_step_needed',
    'mail_limit',
    'message_off',
    'postcode_invalid',
    'postcode_unknown',
    'postcode_unavailable',
];

function attemptsAt(limit: LimitName): ShopProblem {
    return { code: 'too_many_attempts', values: { limit, waitSeconds: 60 } };
}

describe('the texts of the account', () => {
    it.each(TEXTS)('says what $code means', (problem, moment, text) => {
        expect(ShopProblem.parse(problem)).toEqual(problem);
        expect(accountProblemText(problem, moment)).toBe(text);
    });

    it('has a text for every code of its groups', () => {
        expect(TEXTS.map(([{ code }]) => code)).toEqual(OWN_CODES);
    });

    it('leaves the codes of another part to that part', () => {
        expect(
            accountProblemText(
                { code: 'cart_empty', values: {} },
                AccountMoment.SignIn,
            ),
        ).toBeNull();
    });

    it.each(Object.values(AccountMoment))(
        'never says at %s that a mail was sent when it is off',
        (moment) => {
            const text = accountProblemText(
                {
                    code: 'message_off',
                    values: { kind: MessageKind.PasswordReset },
                },
                moment,
            );
            expect(text).toMatch(/kunnen (?:deze e-mail )?nu/);
        },
    );
});

describe('the same code at another moment', () => {
    it.each(['link_used', 'link_expired', 'link_unknown'] as const)(
        'speaks of a password link at %s',
        (code) => {
            expect(
                accountProblemText(
                    { code, values: {} },
                    AccountMoment.SetPassword,
                ),
            ).toBe(PASSWORD_LINK);
        },
    );

    it('asks to use a link before Google is connected', () => {
        expect(
            accountProblemText(
                { code: 'address_in_use', values: {} },
                AccountMoment.Google,
            ),
        ).toContain('Log in met een link per e-mail');
    });
});

describe('too many tries', () => {
    it.each([
        [
            LimitName.LoginUser,
            AccountMoment.SignIn,
            'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.',
        ],
        [LimitName.MagicLinkIp, AccountMoment.SignIn, LATER],
        [LimitName.MagicLinkIpDay, AccountMoment.SignIn, NO_LINK_TODAY],
        [LimitName.LostPasswordIp, AccountMoment.SetPassword, LATER],
        [LimitName.AccountMailTotal, AccountMoment.SetPassword, HARDLY_TODAY],
        [LimitName.AccountMailTotal, AccountMoment.ClaimOrders, NOTHING_TODAY],
    ])('at the limit %s during %s', (limit, moment, text) => {
        expect(accountProblemText(attemptsAt(limit), moment)).toBe(text);
    });

    it.each([
        [
            AccountMoment.SignIn,
            'We kunnen nu geen inloglink mailen. Log in met je wachtwoord of met Google.',
        ],
        [
            AccountMoment.SetPassword,
            'We kunnen deze e-mail nu niet versturen. Neem contact met ons op.',
        ],
    ])('names no day for the limit of a month at %s', (moment, text) => {
        expect(
            accountProblemText(
                { code: 'mail_limit', values: { period: 'month' } },
                moment,
            ),
        ).toBe(text);
    });

    it('speaks of later for the limit of an hour', () => {
        expect(
            accountProblemText(
                { code: 'mail_limit', values: { period: 'hour' } },
                AccountMoment.SignIn,
            ),
        ).toBe(LATER);
    });
});

describe.each(LOCALES)('every refusal in %s', (locale) => {
    const t = translatorIn(locale, 'problems.account');
    const every = [
        ...TEXTS.map(([problem]) => problem),
        ...[
            LimitName.LoginUser,
            LimitName.MagicLinkIp,
            LimitName.AccountMailTotal,
        ].map(attemptsAt),
    ];

    it.each(Object.values(AccountMoment))('is a sentence at %s', (moment) => {
        for (const problem of every) {
            const text = textOfProblem(t, problem, moment);
            expect(text).toMatch(/\.$/);
            expect(text).not.toContain(problem.code);
            expect(text).not.toMatch(/[{}]|problems\./);
        }
    });

    it('is not the Dutch one', () => {
        for (const problem of locale === Locale.Dutch ? [] : every) {
            expect(textOfProblem(t, problem, AccountMoment.SignIn)).not.toBe(
                accountProblemText(problem, AccountMoment.SignIn),
            );
        }
    });
});
