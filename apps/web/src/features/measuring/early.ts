export interface EarlySettings {
    readonly choiceCookie: string;
    readonly choiceRevision: number;
    readonly languages: readonly string[];
    readonly measurementId: string;
    readonly privateParameters: readonly string[];
    readonly privatePaths: readonly string[];
}

export type Signal = 'denied' | 'granted';

export interface ConsentSignals {
    readonly ad_personalization: Signal;
    readonly ad_storage: Signal;
    readonly ad_user_data: Signal;
    readonly analytics_storage: Signal;
    readonly functionality_storage: 'granted';
    readonly personalization_storage: Signal;
    readonly security_storage: 'granted';
}

declare global {
    interface Window {
        [optOut: `ga-disable-${string}`]: boolean | undefined;
        gtag?: (...command: unknown[]) => void;
        isPrivateLanding?: boolean;
    }
}

function startEarly(settings: EarlySettings): void {
    const dataLayer = window.dataLayer ?? [];
    const gtag = function gtag() {
        dataLayer.push(arguments);
    } as (...command: unknown[]) => void;
    Object.assign(window, { dataLayer, gtag });

    const readCookie = (name: string): string | null => {
        const start = `${name}=`;
        const entry = document.cookie
            .split(';')
            .map((cookie) => cookie.trim())
            .find((cookie) => cookie.startsWith(start));
        return entry === undefined ? null : entry.slice(start.length);
    };
    const isMoment = (value: unknown): boolean =>
        typeof value === 'string' && !Number.isNaN(Date.parse(value));
    const isObject = (
        value: unknown,
    ): value is Readonly<Record<string, unknown>> =>
        typeof value === 'object' && value !== null;
    const isText = (value: unknown): boolean =>
        typeof value === 'string' && value !== '';

    const readKinds = (): readonly unknown[] | null => {
        const saved = readCookie(settings.choiceCookie);
        if (saved === null) {
            return null;
        }
        try {
            const choice: unknown = JSON.parse(decodeURIComponent(saved));
            return isObject(choice) &&
                Array.isArray(choice.categories) &&
                choice.revision === settings.choiceRevision &&
                isText(choice.consentId) &&
                isMoment(choice.consentTimestamp) &&
                isMoment(choice.lastConsentTimestamp)
                ? choice.categories
                : null;
        } catch {
            return null;
        }
    };

    const kinds = readKinds();
    const isRefused = kinds !== null && !kinds.includes('statistics');
    const ads = kinds?.includes('marketing') ? 'granted' : 'denied';
    if (isRefused && settings.measurementId !== '') {
        window[`ga-disable-${settings.measurementId}`] = true;
    }
    gtag('consent', 'default', {
        ad_personalization: ads,
        ad_storage: ads,
        ad_user_data: ads,
        analytics_storage: isRefused ? 'denied' : 'granted',
        functionality_storage: 'granted',
        personalization_storage: ads,
        security_storage: 'granted',
    } satisfies ConsentSignals);

    const [, first = '', ...rest] = window.location.pathname.split('/');
    const path = settings.languages.includes(first)
        ? `/${rest.join('/')}/`
        : `${window.location.pathname}/`;
    const search = new URLSearchParams(window.location.search);
    Object.assign(window, {
        isPrivateLanding:
            settings.privatePaths.some((start) => path.startsWith(start)) ||
            settings.privateParameters.some((name) => search.has(name)),
    });
}

export function earlyScript(settings: EarlySettings): string {
    const given = JSON.stringify(settings).replaceAll('<', String.raw`\u003c`);
    return `(${startEarly.toString()})(${given});`;
}
