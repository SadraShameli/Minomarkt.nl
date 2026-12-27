'use client';

import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { useSyncExternalStore } from 'react';

import { connectMeasure } from '~/lib/measure';
import { onDemand } from '~/lib/on-demand';

import {
    type AskedKind,
    type Choice,
    CHOICE_COOKIE,
    CHOICE_REVISION,
    type Consent,
    consentOf,
    currentConsent,
    holdConsent,
    isAllowed,
    isMapAllowed,
    MAP_ALLOWED,
    MAP_COOKIE,
    NOTHING_CHOSEN,
    runsUntilRefused,
    writeCookie,
} from './choice';
import {
    browserValuesToClear,
    cookiesToClear,
    tabValuesToClear,
} from './services';

const DAYS_KEPT = 365;
const SECONDS_KEPT = DAYS_KEPT * 24 * 60 * 60;
const LANGUAGE = 'nl';
const ASKED_KINDS: readonly AskedKind[] = [
    ConsentKind.Statistics,
    ConsentKind.Marketing,
];

const cookieLibrary = onDemand(() => import('vanilla-cookieconsent'));

type CookieLibrary = Awaited<ReturnType<typeof cookieLibrary.load>>;

const changeListeners = new Set<() => void>();
const refusalListeners = new Set<() => void>();
let known: Consent | null = null;
let isStarted = false;

function knownConsent(): Consent {
    known ??= currentConsent();
    return known;
}

function isSame(one: Consent, other: Consent): boolean {
    return (
        one.statistics === other.statistics &&
        one.marketing === other.marketing &&
        one.map === other.map
    );
}

function allowedKinds(choice: Choice): AskedKind[] {
    return ASKED_KINDS.filter((kind) => choice[kind]);
}

function runLibrary({ run }: CookieLibrary): void {
    void run({
        autoClearCookies: false,
        autoShow: false,
        categories: {
            [ConsentKind.Functional]: { enabled: true, readOnly: true },
            [ConsentKind.Statistics]: { enabled: true },
            [ConsentKind.Marketing]: {},
        },
        cookie: {
            expiresAfterDays: DAYS_KEPT,
            name: CHOICE_COOKIE,
            sameSite: 'Lax',
        },
        hideFromBots: false,
        language: {
            default: LANGUAGE,
            translations: {
                [LANGUAGE]: {
                    consentModal: {},
                    preferencesModal: { sections: [] },
                },
            },
        },
        manageScriptTags: false,
        mode: 'opt-out',
        revision: CHOICE_REVISION,
    });
}

function isBlockedStorage(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'SecurityError';
}

function clearValues(openStore: () => Storage, names: readonly string[]): void {
    try {
        const store = openStore();
        for (const name of names) {
            store.removeItem(name);
        }
    } catch (error) {
        if (!isBlockedStorage(error)) {
            throw error;
        }
    }
}

function clearKind(kind: AskedKind, { eraseCookies }: CookieLibrary): void {
    eraseCookies(cookiesToClear(kind));
    clearValues(() => window.sessionStorage, tabValuesToClear(kind));
    clearValues(() => window.localStorage, browserValuesToClear(kind));
}

function clearRefused(consent: Consent, library: CookieLibrary): void {
    for (const kind of ASKED_KINDS) {
        if (consent[kind] === MeasuringChoice.Refused) {
            clearKind(kind, library);
        }
    }
}

function stopStatistics(): void {
    connectMeasure(null);
    for (const listener of refusalListeners) {
        listener();
    }
}

function withoutYes(answer: MeasuringChoice): MeasuringChoice {
    return answer === MeasuringChoice.Yes ? MeasuringChoice.NotChosen : answer;
}

function keep(consent: Consent): void {
    holdConsent(null);
    if (!isSame(currentConsent(), consent)) {
        holdConsent({
            statistics: withoutYes(consent.statistics),
            marketing: withoutYes(consent.marketing),
            map: consent.map,
        });
    }
}

function tellChange(): void {
    known = currentConsent();
    for (const listener of changeListeners) {
        listener();
    }
}

async function clearWhenLoaded(): Promise<void> {
    try {
        const library = await cookieLibrary.load();
        clearRefused(currentConsent(), library);
    } catch (error) {
        reportError(error);
    }
}

function followOtherTabs(): void {
    const before = knownConsent();
    const consent = currentConsent();
    if (isSame(before, consent)) {
        return;
    }
    cookieLibrary.read()?.reset();
    if (!runsUntilRefused(ConsentKind.Statistics, consent)) {
        stopStatistics();
    }
    void clearWhenLoaded();
    tellChange();
}

export async function prepareChoice(): Promise<void> {
    await cookieLibrary.load().catch(() => undefined);
}

export function startConsent(): void {
    if (isStarted) {
        return;
    }
    isStarted = true;
    if (!runsUntilRefused(ConsentKind.Statistics)) {
        connectMeasure(null);
    }
    document.addEventListener('visibilitychange', followOtherTabs);
    window.addEventListener('pageshow', followOtherTabs);
}

function store(choice: Choice, library: CookieLibrary): void {
    const consent = consentOf(choice, false);
    runLibrary(library);
    library.acceptCategory(allowedKinds(choice));
    library.eraseCookies(MAP_COOKIE);
    keep(consent);
    clearRefused(consent, library);
    tellChange();
}

async function storeWhenLoaded(choice: Choice): Promise<void> {
    try {
        store(choice, await cookieLibrary.load());
    } catch (error) {
        reportError(error);
    }
}

export function saveChoice(choice: Choice): void {
    startConsent();
    if (!choice.statistics) {
        stopStatistics();
    }
    const library = cookieLibrary.read();
    if (library === null) {
        keep(consentOf(choice, false));
        tellChange();
        void storeWhenLoaded(choice);
    } else {
        store(choice, library);
    }
}

export function allowMap(): void {
    const consent = currentConsent();
    if (isMapAllowed(consent)) {
        return;
    }
    writeCookie(MAP_COOKIE, MAP_ALLOWED, SECONDS_KEPT);
    keep({ ...consent, map: true });
    tellChange();
}

export function onConsentChange(listener: () => void): () => void {
    changeListeners.add(listener);
    return () => {
        changeListeners.delete(listener);
    };
}

export function beforeStatisticsStop(listener: () => void): () => void {
    refusalListeners.add(listener);
    return () => {
        refusalListeners.delete(listener);
    };
}

export function whenAllowed(kind: AskedKind, start: () => void): () => void {
    if (isAllowed(kind)) {
        start();
        return () => undefined;
    }
    const stop = onConsentChange(() => {
        if (isAllowed(kind)) {
            stop();
            start();
        }
    });
    return stop;
}

export function useConsent(): Consent {
    return useSyncExternalStore(
        onConsentChange,
        knownConsent,
        () => NOTHING_CHOSEN,
    );
}
