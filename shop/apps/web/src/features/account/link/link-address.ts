import { ProblemCode } from '@minomarkt/shared/problems';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import { LinkKind } from '@minomarkt/shared/values/people';

import { AccountMoment } from '~/components/problem-text/account';

export const LINK_PAGE = '/account/link/';
export const MOMENT_PARAMETER = 'soort';

const LINKS_IN_MAILS = [
    { moment: AccountMoment.SignIn, parameter: 'mino_auth', word: 'inloggen' },
    {
        moment: AccountMoment.EmailChange,
        parameter: 'mino_email_link',
        word: 'adres',
    },
    {
        moment: AccountMoment.EmailUndo,
        parameter: 'mino_email_undo',
        word: 'herstel',
    },
    { moment: null, parameter: 'code', word: null },
] as const;

export type LinkMoment = (typeof LINKS_IN_MAILS)[number]['moment'];

export interface MailLink {
    readonly code: string;
    readonly moment: LinkMoment;
}

export function readMailLink(parameters: URLSearchParams): MailLink | null {
    for (const { moment, parameter } of LINKS_IN_MAILS) {
        const link = CodeInput.safeParse({ code: parameters.get(parameter) });
        if (link.success) {
            return { code: link.data.code, moment };
        }
    }
    return null;
}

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
    const word = LINKS_IN_MAILS.find((link) => link.moment === moment)?.word;
    return word
        ? `${LINK_PAGE}?${new URLSearchParams({ [MOMENT_PARAMETER]: word })}`
        : LINK_PAGE;
}

export function askedMoment(word: unknown): LinkMoment {
    return (
        LINKS_IN_MAILS.find((link) => link.word !== null && link.word === word)
            ?.moment ?? null
    );
}
