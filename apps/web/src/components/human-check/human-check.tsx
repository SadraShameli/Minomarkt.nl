'use client';

import { useLocale, useTranslations } from 'next-intl';
import Script from 'next/script';
import {
    type Ref,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';
import * as z from 'zod/mini';

import type { HumanAction } from '~/lib/human-action';
import { apiRoutes } from '~/lib/routes';
import { cn } from '~/lib/utils';

const SCRIPT =
    'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const LONGEST_WAIT_MS = 30_000;

const SiteKey = z.object({ siteKey: z.nullable(z.string()) });

interface Turnstile {
    readonly remove: (widget: string) => void;
    readonly render: (
        place: HTMLElement,
        settings: Readonly<Record<string, unknown>>,
    ) => string;
    readonly reset: (widget: string) => void;
}

declare global {
    interface Window {
        turnstile?: Turnstile;
    }
}

export interface HumanCheckHandle {
    readonly start: () => void;
    readonly takeToken: () => Promise<string | null>;
}

interface Slot {
    readonly give: (token: string | null) => void;
    isGiven: boolean;
    readonly token: Promise<string | null>;
}

function emptySlot(): Slot {
    let give: Slot['give'] = () => undefined;
    const token = new Promise<string | null>((resolve) => {
        give = resolve;
    });
    const slot: Slot = {
        give: (given) => {
            slot.isGiven = true;
            give(given);
        },
        isGiven: false,
        token,
    };
    return slot;
}

async function readSiteKey(): Promise<string | null> {
    try {
        const answer = await fetch(apiRoutes.humanCheck, {
            cache: 'no-store',
        });
        return SiteKey.parse(await answer.json()).siteKey;
    } catch (error) {
        reportError(error);
        return null;
    }
}

export function HumanCheck({
    action,
    ref,
}: {
    readonly action: HumanAction;
    readonly ref: Ref<HumanCheckHandle>;
}) {
    const locale = useLocale();
    const t = useTranslations('faults');
    const [siteKey, setSiteKey] = useState<string | null>(null);
    const [isAsking, setIsAsking] = useState(false);
    const [isReady, setIsReady] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const taking = useRef(false);
    const place = useRef<HTMLDivElement>(null);
    const widget = useRef<string | null>(null);
    const slot = useRef<Slot | null>(null);
    const hasStarted = useRef(false);

    function present(): Slot {
        slot.current ??= emptySlot();
        return slot.current;
    }

    function failed(): void {
        hasStarted.current = false;
        setSiteKey(null);
        setIsReady(false);
        setAttempt((previous) => previous + 1);
        present().give(null);
    }

    function start(): void {
        if (hasStarted.current) {
            return;
        }
        if (slot.current?.isGiven) {
            slot.current = null;
        }
        hasStarted.current = true;
        void readSiteKey().then((key) => {
            if (key === null) {
                hasStarted.current = false;
                present().give(null);
            } else {
                setSiteKey(key);
            }
        });
    }

    useImperativeHandle(ref, () => ({
        start,
        takeToken: async () => {
            if (taking.current) {
                return null;
            }
            taking.current = true;
            start();
            let timer: number | undefined;
            const token = await Promise.race([
                present().token,
                new Promise<null>((resolve) => {
                    timer = window.setTimeout(resolve, LONGEST_WAIT_MS, null);
                }),
            ]);
            window.clearTimeout(timer);
            slot.current = null;
            taking.current = false;
            if (widget.current === null && hasStarted.current) {
                failed();
            }
            if (widget.current !== null) {
                window.turnstile?.reset(widget.current);
            }
            return token;
        },
    }));

    useEffect(() => {
        const api = window.turnstile;
        const element = place.current;
        if (!isReady || siteKey === null || !api || element === null) {
            return;
        }
        const id = api.render(element, {
            action,
            appearance: 'interaction-only',
            'after-interactive-callback': () => setIsAsking(false),
            'before-interactive-callback': () => setIsAsking(true),
            callback: (token: string) => {
                if (slot.current?.isGiven) {
                    slot.current = null;
                }
                present().give(token);
            },
            'error-callback': () => present().give(null),
            'expired-callback': () => {
                slot.current?.give(null);
                slot.current = null;
            },
            language: locale,
            'response-field': false,
            sitekey: siteKey,
            size: 'flexible',
            theme: 'light',
        });
        widget.current = id;
        return () => {
            api.remove(id);
            widget.current = null;
            if (slot.current?.isGiven) {
                slot.current = null;
            }
            setIsAsking(false);
        };
    }, [action, isReady, locale, siteKey]);

    return (
        <div className={cn('col-span-full', !isAsking && 'absolute')}>
            <p className={cn(!isAsking && 'sr-only')} role="status">
                {isAsking && t('confirmHuman')}
            </p>
            <div ref={place} />
            {siteKey !== null && (
                <Script
                    key={attempt}
                    onError={failed}
                    onReady={() => setIsReady(true)}
                    src={attempt === 0 ? SCRIPT : `${SCRIPT}&retry=${attempt}`}
                />
            )}
        </div>
    );
}
