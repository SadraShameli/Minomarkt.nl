'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { RefusalKind } from '@minomarkt/shared/values/people';
import { type ReactNode, useActionState } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Review } from '~/components/drawings/review';
import { ReviewDone } from '~/components/drawings/review-done';
import { ReviewFailed } from '~/components/drawings/review-failed';
import { ArrowLink } from '~/components/page/arrow-link';
import { NoticePage } from '~/components/page/notice-page';
import {
    NoticeActions,
    type NoticeFace,
    NoticeSign,
} from '~/components/page/notice-sign';
import { ActionButton } from '~/components/page/page-actions';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';

import { stopMessages } from './actions';
import type { StopLink } from './stop-link';
import { NOTHING_ASKED, StopState } from './stop-state';
import { STOP_TEXTS } from './stop-texts';

const TRAIL = [{ title: 'Home', url: '/' }, { title: 'Afmelden' }];
const HOME = { title: 'Terug naar de homepagina', url: '/' };
const CONTACT = { title: 'Contact opnemen', url: '/contact/' };

const DRAWINGS = {
    [StopState.Asking]: Review,
    [StopState.Done]: ReviewDone,
    [StopState.Failed]: ReviewFailed,
} as const satisfies Readonly<Record<StopState, unknown>>;

function problemText({ code }: Refusal): string {
    return code === ProblemCode.TooManyAttempts
        ? 'Je hebt dit te vaak geprobeerd. Wacht even en probeer het dan opnieuw.'
        : GENERAL_FAULT;
}

function faceOf(
    state: StopState,
    kind: StopLink['kind'],
    action: ReactNode,
): NoticeFace {
    const Picture = DRAWINGS[state];
    return {
        ...STOP_TEXTS[kind][state],
        action,
        drawing: (
            <MovingDrawing movement={MovementName.Review}>
                <Picture />
            </MovingDrawing>
        ),
    };
}

const FAILED_ACTIONS = (
    <NoticeActions>
        <ActionButton link={CONTACT} />
        <ArrowLink link={HOME} />
    </NoticeActions>
);

export function WrongStopLink() {
    return (
        <NoticePage trail={TRAIL}>
            <NoticeSign
                face={faceOf(
                    StopState.Failed,
                    RefusalKind.Review,
                    FAILED_ACTIONS,
                )}
            />
        </NoticePage>
    );
}

export function StopNotice({ link }: { readonly link: StopLink }) {
    const [{ problem, refusals, state }, stop, isStopping] = useActionState(
        stopMessages,
        NOTHING_ASKED,
    );
    const question = faceOf(
        StopState.Asking,
        link.kind,
        <NoticeActions render={<form action={stop} />}>
            <input name="key" type="hidden" value={link.key} />
            <input name="kind" type="hidden" value={link.kind} />
            {problem !== null && (
                <p className="w-full text-primary-700" role="alert">
                    {problemText(problem)}
                </p>
            )}
            <Button
                aria-busy={isStopping}
                disabled={isStopping}
                type="submit"
                variant="dark"
            >
                Afmelden
            </Button>
        </NoticeActions>,
    );
    const answers: Readonly<Record<StopState, NoticeFace>> = {
        [StopState.Asking]: question,
        [StopState.Done]: faceOf(
            StopState.Done,
            link.kind,
            <NoticeActions>
                <ActionButton link={HOME} />
            </NoticeActions>,
        ),
        [StopState.Failed]: faceOf(
            StopState.Failed,
            link.kind,
            FAILED_ACTIONS,
        ),
    };
    const isAnswered = state !== StopState.Asking;

    return (
        <NoticePage isAnswer={isAnswered || refusals > 0} trail={TRAIL}>
            <NoticeSign
                face={answers[state]}
                previous={isAnswered ? question : undefined}
                refusals={refusals}
            />
        </NoticePage>
    );
}
