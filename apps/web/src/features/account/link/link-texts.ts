import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { LinkView } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';

import { AccountMoment } from '~/components/problem-text/account';
import type { Translator } from '~/lib/i18n/translator';

import { DEAD_LINKS } from './link-address';

export interface LinkTexts {
    readonly button: string;
    readonly showsPrivacy: boolean;
    readonly text: string;
    readonly title: string;
}

type LinkLook = Pick<LinkView, 'kind' | 'newAccount' | 'privacyKind'>;

function pageOf({ kind, newAccount, privacyKind }: LinkLook) {
    switch (kind) {
        case LinkKind.SignIn: {
            return newAccount ? 'newAccount' : 'signIn';
        }
        case LinkKind.ClaimOrders: {
            return 'claim';
        }
        case LinkKind.EmailChange: {
            return 'addressChange';
        }
        case LinkKind.EmailUndo: {
            return 'addressUndo';
        }
        case LinkKind.Privacy: {
            return privacyKind === PrivacyKind.Erase ? 'erase' : 'copy';
        }
        default: {
            return null;
        }
    }
}

export function textsOfLink(
    t: Translator<'link'>,
    link: LinkLook,
): LinkTexts | null {
    const page = pageOf(link);
    return page === null
        ? null
        : {
              button: t(`kinds.${page}.button`),
              showsPrivacy: page === 'newAccount',
              text: t(`kinds.${page}.text`),
              title: t(`kinds.${page}.title`),
          };
}

function keyOfDeadLink({ code }: ShopProblem, moment: AccountMoment) {
    if (moment === AccountMoment.EmailUndo) {
        return 'addressUndo';
    }
    if (moment === AccountMoment.EmailChange) {
        return code === ProblemCode.LinkUsed
            ? 'addressChangeUsed'
            : 'addressChange';
    }
    if (moment !== AccountMoment.SignIn) {
        return 'other';
    }
    switch (code) {
        case ProblemCode.LinkExpired: {
            return 'signInExpired';
        }
        case ProblemCode.LinkUsed: {
            return 'signInUsed';
        }
        default: {
            return 'signInUnknown';
        }
    }
}

export function deadLinkText(
    t: Translator<'link'>,
    problem: ShopProblem,
    moment: AccountMoment,
): string | null {
    return DEAD_LINKS.includes(problem.code)
        ? t(`dead.${keyOfDeadLink(problem, moment)}`)
        : null;
}
