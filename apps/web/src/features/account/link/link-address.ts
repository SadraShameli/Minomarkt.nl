import { ProblemCode } from '@minomarkt/shared/problems';
import { LinkKind } from '@minomarkt/shared/values/people';

import { AccountMoment } from '~/components/problem-text/account';
import { routes } from '~/lib/routes';

export const MOMENT_PARAMETER = 'soort';

export const LINKS_IN_MAILS = [
    { moment: AccountMoment.SignIn, word: 'inloggen' },
    { moment: AccountMoment.EmailChange, word: 'adres' },
    { moment: AccountMoment.EmailUndo, word: 'herstel' },
    { moment: null, word: 'code' },
] as const;

export type LinkMoment = (typeof LINKS_IN_MAILS)[number]['moment'];

const MOMENTS: Readonly<Partial<Record<LinkKind, AccountMoment>>> = {
    [LinkKind.ClaimOrders]: AccountMoment.ClaimOrders,
    [LinkKind.EmailChange]: AccountMoment.EmailChange,
    [LinkKind.EmailUndo]: AccountMoment.EmailUndo,
    [LinkKind.Privacy]: AccountMoment.Privacy,
};

export const DEAD_LINKS: readonly ProblemCode[] = [
    ProblemCode.LinkExpired,
    ProblemCode.LinkUnknown,
    ProblemCode.LinkUsed,
];

export function momentOfKind(kind: LinkKind): AccountMoment {
    return MOMENTS[kind] ?? AccountMoment.SignIn;
}

export function linkPageOf(moment: AccountMoment | null): string {
    const word =
        moment === null
            ? undefined
            : LINKS_IN_MAILS.find((link) => link.moment === moment)?.word;
    return word
        ? `${routes.account.link}?${new URLSearchParams({ [MOMENT_PARAMETER]: word })}`
        : routes.account.link;
}

export function askedMoment(word: unknown): LinkMoment {
    return LINKS_IN_MAILS.find((link) => link.word === word)?.moment ?? null;
}
