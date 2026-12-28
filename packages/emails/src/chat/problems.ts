import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import { PROBLEM_TEXTS, type ProblemTexts } from '../lib/problem-texts.ts';
import { Notice } from './texts.ts';

const OPEN_AGAIN = 'Open het opnieuw.';

const TEXTS: ProblemTexts = {
    ...PROBLEM_TEXTS,
    [ProblemCode.ChangedMeanwhile]: (now) =>
        `${PROBLEM_TEXTS.changed_meanwhile(now)} ${OPEN_AGAIN}`,
    [ProblemCode.ConfirmationExpired]: (values) =>
        `${PROBLEM_TEXTS.confirmation_expired(values)} Open de actie opnieuw als je verder wilt.`,
    [ProblemCode.DetailsMissing]: (values) =>
        `${PROBLEM_TEXTS.details_missing(values)} Controleer je antwoorden.`,
    [ProblemCode.NotAllowed]: () => Notice.NotAllowed,
    [ProblemCode.TooManyAttempts]: () => Notice.TooMany,
};

export function problemText({ code, values }: ShopProblem): string {
    const write = TEXTS[code] as (known: ShopProblem['values']) => string;
    return write(values);
}
