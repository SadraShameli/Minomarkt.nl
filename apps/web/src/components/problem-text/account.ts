import { LimitName, LIMITS, LimitText } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { LinkKind } from '@minomarkt/shared/values/people';

import type { Translator } from '~/lib/i18n/translator';

export const AccountMoment = {
    ClaimOrders: LinkKind.ClaimOrders,
    EmailChange: LinkKind.EmailChange,
    EmailUndo: LinkKind.EmailUndo,
    Google: 'google',
    Privacy: LinkKind.Privacy,
    SetPassword: LinkKind.SetPassword,
    SignIn: LinkKind.SignIn,
} as const;

export type AccountMoment = (typeof AccountMoment)[keyof typeof AccountMoment];

export type AccountProblems = Translator<'problems.account'>;

function dayLimitText(t: AccountProblems, moment: AccountMoment): string {
    switch (moment) {
        case AccountMoment.SetPassword: {
            return t('noMailTodayPassword');
        }
        case AccountMoment.SignIn: {
            return t('noMailTodaySignIn');
        }
        default: {
            return t('noMailToday');
        }
    }
}

function noMailText(t: AccountProblems, moment: AccountMoment): string {
    return moment === AccountMoment.SignIn
        ? t('messageOffSignIn')
        : t('messageOff');
}

function mailLimitText(
    t: AccountProblems,
    period: MailLimitPeriod,
    moment: AccountMoment,
): string {
    switch (period) {
        case MailLimitPeriod.Day: {
            return dayLimitText(t, moment);
        }
        case MailLimitPeriod.Hour: {
            return t('askLater');
        }
        case MailLimitPeriod.Month: {
            return noMailText(t, moment);
        }
    }
}

function attemptsText(
    t: AccountProblems,
    name: string,
    moment: AccountMoment,
): string {
    if (name === LimitName.MagicLinkIpDay) {
        return dayLimitText(t, moment);
    }
    const limit = Object.values(LimitName).find((known) => known === name);
    switch (limit && LIMITS[limit].text) {
        case LimitText.AccountMail: {
            return dayLimitText(t, moment);
        }
        case LimitText.SignIn: {
            return t('tooManySignIns');
        }
        default: {
            return t('askLater');
        }
    }
}

export function accountProblemText(
    t: AccountProblems,
    problem: ShopProblem,
    moment: AccountMoment,
): string | null {
    switch (problem.code) {
        case ProblemCode.LinkExpired:
        case ProblemCode.LinkUnknown:
        case ProblemCode.LinkUsed: {
            return t('deadLink');
        }
        case ProblemCode.SignInFailed: {
            return moment === AccountMoment.Google
                ? t('signInFailedGoogle')
                : t('signInFailed');
        }
        case ProblemCode.WrongPassword: {
            return t('wrongPassword');
        }
        case ProblemCode.PasswordTooShort: {
            return t('passwordTooShort', { minimum: problem.values.minimum });
        }
        case ProblemCode.AddressInUse: {
            return moment === AccountMoment.Google
                ? t('addressInUseGoogle')
                : t('addressInUse');
        }
        case ProblemCode.GoogleInUse: {
            return t('googleInUse');
        }
        case ProblemCode.GoogleUnconfirmed: {
            return t('googleUnconfirmed');
        }
        case ProblemCode.SecondStepNeeded: {
            return t('staffAddress');
        }
        case ProblemCode.MailLimit: {
            return mailLimitText(t, problem.values.period, moment);
        }
        case ProblemCode.MessageOff: {
            return noMailText(t, moment);
        }
        case ProblemCode.TooManyAttempts: {
            return attemptsText(t, problem.values.limit, moment);
        }
        case ProblemCode.PostcodeInvalid: {
            return t('postcodeInvalid');
        }
        case ProblemCode.PostcodeUnknown: {
            return t('postcodeUnknown');
        }
        case ProblemCode.PostcodeUnavailable: {
            return t('postcodeUnavailable');
        }
        default: {
            return null;
        }
    }
}
