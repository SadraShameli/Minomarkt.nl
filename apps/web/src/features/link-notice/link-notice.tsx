'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { type ReactNode, useActionState } from 'react';

import { useChosenPages } from '~/components/frame/chosen-pages';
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
import { routes } from '~/lib/routes';

import { type LinkAnswer, LinkState, NOTHING_ASKED } from './link-answer';

const HOME = { title: 'Terug naar de homepagina', url: routes.home };

export interface LinkText {
    readonly text: string;
    readonly title: string;
}

export type LinkTexts = Readonly<Record<LinkState, LinkText>>;

interface LinkLook {
    readonly drawings: Readonly<Record<LinkState, ReactNode>>;
    readonly texts: LinkTexts;
    readonly trail: string;
}

interface LinkNoticeProps extends LinkLook {
    readonly act: (previous: LinkAnswer, form: FormData) => Promise<LinkAnswer>;
    readonly button: string;
    readonly fields: Readonly<Record<string, string>>;
}

function FailedActions() {
    const { contact } = useChosenPages();

    return (
        <NoticeActions>
            <ActionButton link={{ title: 'Contact opnemen', url: contact }} />
            <ArrowLink link={HOME} />
        </NoticeActions>
    );
}

function trailTo(title: string) {
    return [{ title: 'Home', url: routes.home }, { title }];
}

function problemText({ code }: Refusal): string {
    return code === ProblemCode.TooManyAttempts
        ? 'Je hebt dit te vaak geprobeerd. Wacht even en probeer het dan opnieuw.'
        : GENERAL_FAULT;
}

export function WrongLink({ drawings, texts, trail }: LinkLook) {
    return (
        <NoticePage trail={trailTo(trail)}>
            <NoticeSign
                face={{
                    ...texts[LinkState.Failed],
                    action: <FailedActions />,
                    drawing: drawings[LinkState.Failed],
                }}
            />
        </NoticePage>
    );
}

export function LinkNotice({
    act,
    button,
    drawings,
    fields,
    texts,
    trail,
}: LinkNoticeProps) {
    const [{ problem, refusals, state }, start, isBusy] = useActionState(
        act,
        NOTHING_ASKED,
    );
    const faceOf = (of: LinkState, action: ReactNode): NoticeFace => ({
        ...texts[of],
        action,
        drawing: drawings[of],
    });
    const question = faceOf(
        LinkState.Asking,
        <NoticeActions render={<form action={start} />}>
            {Object.entries(fields).map(([name, value]) => (
                <input key={name} name={name} type="hidden" value={value} />
            ))}
            {problem !== null && (
                <p className="w-full text-primary-700" role="alert">
                    {problemText(problem)}
                </p>
            )}
            <Button
                aria-busy={isBusy}
                disabled={isBusy}
                type="submit"
                variant="dark"
            >
                {button}
            </Button>
        </NoticeActions>,
    );
    const answers: Readonly<Record<LinkState, NoticeFace>> = {
        [LinkState.Asking]: question,
        [LinkState.Done]: faceOf(
            LinkState.Done,
            <NoticeActions>
                <ActionButton link={HOME} />
            </NoticeActions>,
        ),
        [LinkState.Failed]: faceOf(LinkState.Failed, <FailedActions />),
    };
    const isAnswered = state !== LinkState.Asking;

    return (
        <NoticePage
            isAnswer={isAnswered || refusals > 0}
            trail={trailTo(trail)}
        >
            <NoticeSign
                face={answers[state]}
                previous={isAnswered ? question : undefined}
                refusals={refusals}
            />
        </NoticePage>
    );
}
