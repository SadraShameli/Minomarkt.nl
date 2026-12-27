import { useTranslations } from 'next-intl';

import { Envelope } from '~/components/drawings/envelope';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { LinkState } from '~/features/link-notice/link-answer';
import {
    LinkNotice,
    type LinkTexts,
    type LinkWords,
    WrongLink,
} from '~/features/link-notice/link-notice';
import type { Translator } from '~/lib/i18n/translator';

import { answerStockAlert } from './actions';
import { AlertAct, type AlertLink } from './alert-link';

const ENVELOPE = (
    <MovingDrawing movement={MovementName.Envelope}>
        <Envelope />
    </MovingDrawing>
);

const DRAWINGS = {
    [LinkState.Asking]: ENVELOPE,
    [LinkState.Done]: ENVELOPE,
    [LinkState.Failed]: ENVELOPE,
} as const;

type PageTranslator = Translator<'pages'>;

function textsOf(
    act: AlertAct,
    common: Translator<'common'>,
    t: PageTranslator,
): LinkTexts {
    return {
        [LinkState.Asking]: {
            text:
                act === AlertAct.Confirm
                    ? common('stockAlert.question')
                    : t('alert.stop.asking.text'),
            title: t(`alert.${act}.asking.title`),
        },
        [LinkState.Done]: {
            text: t(`alert.${act}.done.text`),
            title: t(`alert.${act}.done.title`),
        },
        [LinkState.Failed]: {
            text: t(`alert.${act}.failed.text`),
            title: t(`alert.${act}.failed.title`),
        },
    };
}

function wordsOf(t: PageTranslator): LinkWords {
    return { contact: t('link.contact'), tooMany: t('link.tooMany') };
}

export function WrongAlertLink() {
    const common = useTranslations('common');
    const t = useTranslations('pages');

    return (
        <WrongLink
            drawings={DRAWINGS}
            texts={textsOf(AlertAct.Confirm, common, t)}
            trail={t('alert.page')}
            words={wordsOf(t)}
        />
    );
}

export function AlertNotice({
    link: { act, code },
}: {
    readonly link: AlertLink;
}) {
    const common = useTranslations('common');
    const t = useTranslations('pages');

    return (
        <LinkNotice
            act={answerStockAlert}
            button={t(`alert.${act}.button`)}
            drawings={DRAWINGS}
            fields={{ [act]: code }}
            texts={textsOf(act, common, t)}
            trail={t('alert.page')}
            words={wordsOf(t)}
        />
    );
}
