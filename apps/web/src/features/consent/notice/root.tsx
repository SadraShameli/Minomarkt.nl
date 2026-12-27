'use client';

import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { AnimatePresence } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { PlaceBoundary } from '~/components/frame/place-boundary';
import { showMissingPart } from '~/components/messages';
import type { Choice, Consent } from '~/features/consent/choice';
import { choiceWords } from '~/features/consent/choice-words';
import {
    prepareChoice,
    saveChoice,
    startConsent,
    useConsent,
} from '~/features/consent/consent';
import {
    followOrigin,
    LinkClicks,
    measureFlash,
    PageSpeed,
    TagManager,
} from '~/features/measuring';
import { usePathname } from '~/lib/i18n/navigation';
import { onDemand, useLatePart } from '~/lib/on-demand';
import { useInBrowser } from '~/lib/use-in-browser';

import { CONSENT_OPENER_MARK } from './texts';

const notice = onDemand(async () => {
    const [{ ConsentNotice }] = await Promise.all([
        import('./cards'),
        prepareChoice(),
    ]);
    return ConsentNotice;
});

const FIRST_LINK = 'header a[href]';
const OPENER = `[${CONSENT_OPENER_MARK}]`;

type Props = {
    readonly containerId: string;
    readonly deliveryUrl: string;
    readonly mayMeasure: boolean;
    readonly measurementId: string;
    readonly nonce?: string;
    readonly policyAddress: string;
};

function choiceOf({ marketing, statistics }: Consent): Choice | null {
    return statistics === MeasuringChoice.NotChosen ||
        marketing === MeasuringChoice.NotChosen
        ? null
        : {
              marketing: marketing === MeasuringChoice.Yes,
              statistics: statistics === MeasuringChoice.Yes,
          };
}

function isSameChoice(one: Choice | null, other: Choice | null): boolean {
    return (
        one?.marketing === other?.marketing &&
        one?.statistics === other?.statistics
    );
}

function withoutSlash(path: string): string {
    return path.replace(/\/$/, '');
}

export function ConsentRoot({
    containerId,
    deliveryUrl,
    mayMeasure,
    measurementId,
    nonce,
    policyAddress,
}: Props) {
    const t = useTranslations('consent');
    const path = usePathname();
    const choice = choiceOf(useConsent());
    const isInBrowser = useInBrowser();
    const [hasFailed, setHasFailed] = useState(false);
    const [isAnswered, setIsAnswered] = useState(false);
    const [openedWith, setOpenedWith] = useState<Choice | null>(null);
    const [status, setStatus] = useState('');
    const opener = useRef<HTMLElement | null>(null);
    const isClosedInside = useRef(false);

    const isManaged = openedWith !== null && isSameChoice(openedWith, choice);
    const isAsking = choice === null && !isAnswered;
    const isShown = isInBrowser && (isManaged || isAsking);
    const ConsentNotice = useLatePart(notice, isShown && !hasFailed, () => {
        setHasFailed(true);
        showMissingPart();
    });

    const open = useEffectEvent((event: MouseEvent): void => {
        const pressed =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>(OPENER)
                : null;
        if (pressed === null) {
            return;
        }
        event.preventDefault();
        opener.current = pressed;
        setStatus('');
        setHasFailed(false);
        setIsAnswered(false);
        setOpenedWith(choice);
    });

    useEffect(() => {
        startConsent();
        return followOrigin();
    }, []);

    useEffect(() => {
        measureFlash();
    }, [path]);

    useEffect(() => {
        const press = (event: MouseEvent): void => open(event);
        document.addEventListener('click', press);
        return () => document.removeEventListener('click', press);
    }, []);

    const save = (chosen: Choice): void => {
        isClosedInside.current = true;
        saveChoice(chosen);
        setIsAnswered(true);
        setOpenedWith(null);
        setStatus(t('saved', choiceWords(chosen)));
    };

    const close = (): void => {
        isClosedInside.current = true;
        setOpenedWith(null);
    };

    const giveFocusBack = (): void => {
        const active = document.activeElement;
        const isFocusLost = active === null || active === document.body;
        const isOurs = isClosedInside.current && isFocusLost;
        isClosedInside.current = false;
        if (!isOurs) {
            return;
        }
        const target = opener.current?.checkVisibility({
            visibilityProperty: true,
        })
            ? opener.current
            : document.querySelector<HTMLElement>(FIRST_LINK);
        target?.focus({ preventScroll: true });
        opener.current = null;
    };

    return (
        <>
            <LinkClicks deliveryUrl={deliveryUrl} />
            <PageSpeed />
            <TagManager
                containerId={containerId}
                mayLeave={mayMeasure}
                measurementId={measurementId}
                nonce={nonce}
            />
            <p className="sr-only" role="status">
                {status}
            </p>
            <AnimatePresence onExitComplete={giveFocusBack}>
                {isShown && ConsentNotice && (
                    <PlaceBoundary key="notice">
                        <ConsentNotice
                            isCookieDrawn={
                                withoutSlash(path) ===
                                withoutSlash(policyAddress)
                            }
                            onClose={close}
                            onSave={save}
                            policyAddress={policyAddress}
                            present={isManaged ? choice : null}
                        />
                    </PlaceBoundary>
                )}
            </AnimatePresence>
        </>
    );
}
