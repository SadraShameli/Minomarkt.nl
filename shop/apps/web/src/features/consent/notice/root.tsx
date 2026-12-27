'use client';

import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { AnimatePresence } from 'motion/react';
import { usePathname } from 'next/navigation';
import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import type { Choice, Consent } from '~/features/consent/choice';
import {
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

import { ConsentNotice } from './cards';
import { CONSENT_OPENER_MARK } from './opener-mark';
import { savedText } from './texts';

const FIRST_LINK = 'header a[href]';

type Props = {
    readonly containerId: string;
    readonly deliveryUrl: string;
    readonly mayMeasure: boolean;
    readonly measurementId: string;
    readonly nonce?: string;
    readonly policyAddress: string;
};

function neverChanges(): () => void {
    return () => undefined;
}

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
    const path = usePathname();
    const choice = choiceOf(useConsent());
    const isInBrowser = useSyncExternalStore(
        neverChanges,
        () => true,
        () => false,
    );
    const [isAnswered, setIsAnswered] = useState(false);
    const [openedWith, setOpenedWith] = useState<Choice | null>(null);
    const [status, setStatus] = useState('');
    const opener = useRef<HTMLElement | null>(null);
    const isClosedInside = useRef(false);

    const isManaged = openedWith !== null && isSameChoice(openedWith, choice);
    const isAsking = choice === null && !isAnswered;

    const open = useEffectEvent((event: MouseEvent): void => {
        const pressed =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>(`[${CONSENT_OPENER_MARK}]`)
                : null;
        if (pressed === null) {
            return;
        }
        event.preventDefault();
        opener.current = pressed;
        setStatus('');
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
        setStatus(savedText(chosen));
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
                {isInBrowser && (isManaged || isAsking) && (
                    <ConsentNotice
                        isCookieDrawn={
                            withoutSlash(path) === withoutSlash(policyAddress)
                        }
                        key="notice"
                        onClose={close}
                        onSave={save}
                        policyAddress={policyAddress}
                        present={isManaged ? choice : null}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
