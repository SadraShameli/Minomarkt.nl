import { RefusalKind } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Review } from '~/components/drawings/review';
import { ReviewDone } from '~/components/drawings/review-done';
import { ReviewFailed } from '~/components/drawings/review-failed';
import { LinkState } from '~/features/link-notice/link-answer';
import {
    LinkNotice,
    type LinkTexts,
    type LinkWords,
    WrongLink,
} from '~/features/link-notice/link-notice';
import type { Translator } from '~/lib/i18n/translator';

import { stopMessages } from './actions';
import type { StopLink } from './stop-link';

type PageTranslator = Translator<'pages'>;

function textsOf(kind: StopLink['kind'], t: PageTranslator): LinkTexts {
    return {
        [LinkState.Asking]: {
            text: t(`stop.${kind}.asking.text`),
            title: t(`stop.${kind}.asking.title`),
        },
        [LinkState.Done]: {
            text: t(`stop.${kind}.done.text`),
            title: t(`stop.${kind}.done.title`),
        },
        [LinkState.Failed]: {
            text: t('stop.failed.text'),
            title: t('stop.failed.title'),
        },
    };
}

function wordsOf(t: PageTranslator): LinkWords {
    return { contact: t('link.contact'), tooMany: t('link.tooMany') };
}

function moving(picture: ReactNode) {
    return (
        <MovingDrawing movement={MovementName.Review}>{picture}</MovingDrawing>
    );
}

const DRAWINGS = {
    [LinkState.Asking]: moving(<Review />),
    [LinkState.Done]: moving(<ReviewDone />),
    [LinkState.Failed]: moving(<ReviewFailed />),
} as const;

export function WrongStopLink() {
    const t = useTranslations('pages');

    return (
        <WrongLink
            drawings={DRAWINGS}
            texts={textsOf(RefusalKind.Review, t)}
            trail={t('stop.page')}
            words={wordsOf(t)}
        />
    );
}

export function StopNotice({
    link: { key, kind },
}: {
    readonly link: StopLink;
}) {
    const t = useTranslations('pages');

    return (
        <LinkNotice
            act={stopMessages}
            button={t('stop.button')}
            drawings={DRAWINGS}
            fields={{ key, kind }}
            texts={textsOf(kind, t)}
            trail={t('stop.page')}
            words={wordsOf(t)}
        />
    );
}
