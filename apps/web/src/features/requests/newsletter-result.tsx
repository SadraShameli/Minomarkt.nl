import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import { SignupState } from '@minomarkt/shared/values/requests';
import { useTranslations } from 'next-intl';

import { Envelope } from '~/components/drawings/envelope';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { ArrowLink } from '~/components/page/arrow-link';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeActions, NoticeSign } from '~/components/page/notice-sign';
import { ActionButton } from '~/components/page/page-actions';
import type { Translator } from '~/lib/i18n/translator';
import { routes } from '~/lib/routes';

import { NEWSLETTER_ANCHOR } from './form-names';

export const ResultKind = {
    Done: 'done',
    Failed: 'failed',
    Waiting: 'waiting',
} as const;

export type ResultKind = (typeof ResultKind)[keyof typeof ResultKind];

const LINK_PROBLEMS: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DetailsMissing,
    ProblemCode.LinkExpired,
    ProblemCode.LinkUnknown,
    ProblemCode.LinkUsed,
]);

export function resultTitle(
    result: ResultKind,
    t: Translator<'pages.newsletter'>,
    common: Translator<'common'>,
): string {
    return result === ResultKind.Waiting
        ? common('wait')
        : t(`${result}.title`);
}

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
    const common = useTranslations('common');
    const t = useTranslations('pages.newsletter');
    const home = { title: common('toHome'), url: routes.home };

    return (
        <NoticePage
            trail={[
                { title: common('home'), url: routes.home },
                { title: t('trail') },
            ]}
        >
            <NoticeSign
                face={{
                    action:
                        result === ResultKind.Failed ? (
                            <NoticeActions>
                                <ActionButton
                                    link={{
                                        title: t('again'),
                                        url: `#${NEWSLETTER_ANCHOR}`,
                                    }}
                                />
                                <ArrowLink link={home} />
                            </NoticeActions>
                        ) : (
                            <NoticeActions>
                                <ActionButton link={home} />
                            </NoticeActions>
                        ),
                    drawing: (
                        <MovingDrawing movement={MovementName.Envelope}>
                            <Envelope />
                        </MovingDrawing>
                    ),
                    text: t(`${result}.text`),
                    title: resultTitle(result, t, common),
                }}
            />
        </NoticePage>
    );
}
