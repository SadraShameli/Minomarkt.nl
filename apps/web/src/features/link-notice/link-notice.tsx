'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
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
import { Button } from '~/components/ui/button';
import { routes } from '~/lib/routes';

import { type LinkAnswer, LinkState, NOTHING_ASKED } from './link-answer';

export interface LinkWords {
    readonly contact: string;
    readonly tooMany: string;
}

export interface LinkText {
    readonly text: string;
    readonly title: string;
}

export type LinkTexts = Readonly<Record<LinkState, LinkText>>;

interface LinkLook {
    readonly drawings: Readonly<Record<LinkState, ReactNode>>;
    readonly texts: LinkTexts;
    readonly trail: string;
    readonly words: LinkWords;
}

interface LinkNoticeProps extends LinkLook {
    readonly act: (previous: LinkAnswer, form: FormData) => Promise<LinkAnswer>;
    readonly button: string;
    readonly fields: Readonly<Record<string, string>>;
}

function FailedActions({ title }: { readonly title: string }) {
    const t = useTranslations('common');
    const { contact } = useChosenPages();

    return (
        <NoticeActions>
            <ActionButton link={{ title, url: contact }} />
            <ArrowLink link={{ title: t('toHome'), url: routes.home }} />
        </NoticeActions>
    );
}

export function WrongLink({ drawings, texts, trail, words }: LinkLook) {
    const t = useTranslations('common');

    return (
        <NoticePage
            trail={[{ title: t('home'), url: routes.home }, { title: trail }]}
        >
            <NoticeSign
                face={{
                    ...texts[LinkState.Failed],
                    action: <FailedActions title={words.contact} />,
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
    words,
}: LinkNoticeProps) {
    const t = useTranslations('common');
    const faults = useTranslations('faults');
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
                    {problem.code === ProblemCode.TooManyAttempts
                        ? words.tooMany
                        : faults('general')}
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
                <ActionButton
                    link={{ title: t('toHome'), url: routes.home }}
                />
            </NoticeActions>,
        ),
        [LinkState.Failed]: faceOf(
            LinkState.Failed,
            <FailedActions title={words.contact} />,
        ),
    };
    const isAnswered = state !== LinkState.Asking;

    return (
        <NoticePage
            isAnswer={isAnswered || refusals > 0}
            trail={[{ title: t('home'), url: routes.home }, { title: trail }]}
        >
            <NoticeSign
                face={answers[state]}
                previous={isAnswered ? question : undefined}
                refusals={refusals}
            />
        </NoticePage>
    );
}
