import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import { SignupState } from '@minomarkt/shared/values/requests';

import { Envelope } from '~/components/drawings/envelope';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { ArrowLink } from '~/components/page/arrow-link';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeActions, NoticeSign } from '~/components/page/notice-sign';
import { ActionButton } from '~/components/page/page-actions';
import { routes } from '~/lib/routes';

import { NEWSLETTER_ANCHOR } from './texts';

export const ResultKind = {
    Done: 'done',
    Failed: 'failed',
    Waiting: 'waiting',
} as const;

export type ResultKind = (typeof ResultKind)[keyof typeof ResultKind];

export const RESULT_TEXTS: Readonly<
    Record<ResultKind, { readonly text: string; readonly title: string }>
> = {
    [ResultKind.Done]: {
        text: 'Leuk dat je erbij bent! Vanaf nu krijg je onze nieuwsbrief. Afmelden kan altijd, onderaan elke e-mail.',
        title: 'Je bent aangemeld',
    },
    [ResultKind.Failed]: {
        text: 'Deze link is verlopen of al gebruikt. Meld je onderaan deze pagina opnieuw aan.',
        title: 'Aanmelden niet gelukt',
    },
    [ResultKind.Waiting]: {
        text: 'We konden je aanmelding nu niet afronden. Klik over een paar minuten opnieuw op de link in de e-mail.',
        title: 'Even geduld',
    },
};

const LINK_PROBLEMS: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DetailsMissing,
    ProblemCode.LinkExpired,
    ProblemCode.LinkUnknown,
    ProblemCode.LinkUsed,
]);

const TRAIL = [{ title: 'Home', url: routes.home }, { title: 'Nieuwsbrief' }];
const HOME = { title: 'Terug naar de homepagina', url: routes.home };
const AGAIN = { title: 'Opnieuw aanmelden', url: `#${NEWSLETTER_ANCHOR}` };

export function resultOf(answer: NewsletterAnswer | Refusal): ResultKind {
    if (isProblem(answer)) {
        return LINK_PROBLEMS.has(answer.code)
            ? ResultKind.Failed
            : ResultKind.Waiting;
    }
    switch (answer.state) {
        case SignupState.Accepted: {
            return ResultKind.Done;
        }
        case SignupState.Cancelled:
        case SignupState.Failed: {
            return ResultKind.Failed;
        }
        default: {
            return ResultKind.Waiting;
        }
    }
}

export function NewsletterResult({ result }: { readonly result: ResultKind }) {
    return (
        <NoticePage trail={TRAIL}>
            <NoticeSign
                face={{
                    ...RESULT_TEXTS[result],
                    action:
                        result === ResultKind.Failed ? (
                            <NoticeActions>
                                <ActionButton link={AGAIN} />
                                <ArrowLink link={HOME} />
                            </NoticeActions>
                        ) : (
                            <NoticeActions>
                                <ActionButton link={HOME} />
                            </NoticeActions>
                        ),
                    drawing: (
                        <MovingDrawing movement={MovementName.Envelope}>
                            <Envelope />
                        </MovingDrawing>
                    ),
                }}
            />
        </NoticePage>
    );
}
