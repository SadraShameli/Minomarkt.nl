'use client';

import { RefusalKind } from '@minomarkt/shared/values/people';
import type { ReactNode } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Review } from '~/components/drawings/review';
import { ReviewDone } from '~/components/drawings/review-done';
import { ReviewFailed } from '~/components/drawings/review-failed';
import { LinkState } from '~/features/link-notice/link-answer';
import { LinkNotice, WrongLink } from '~/features/link-notice/link-notice';

import { stopMessages } from './actions';
import type { StopLink } from './stop-link';
import { STOP_TEXTS } from './stop-texts';

const PAGE = 'Afmelden';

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
    return (
        <WrongLink
            drawings={DRAWINGS}
            texts={STOP_TEXTS[RefusalKind.Review]}
            trail={PAGE}
        />
    );
}

export function StopNotice({
    link: { key, kind },
}: {
    readonly link: StopLink;
}) {
    return (
        <LinkNotice
            act={stopMessages}
            button="Afmelden"
            drawings={DRAWINGS}
            fields={{ key, kind }}
            texts={STOP_TEXTS[kind]}
            trail={PAGE}
        />
    );
}
