import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import * as z from 'zod';

export const CHOICE_COOKIE = 'mino_cookies';
export const CHOICE_REVISION = 1;
export const OLD_CHOICE_COOKIE = 'mino_consent';
export const OLD_CHOICE_VERSION = '1';
export const OLD_CHOICE_SEPARATOR = '.';
export const MAP_COOKIE = 'mino_map';
export const MAP_ALLOWED = '1';

export type AskedKind =
    typeof ConsentKind.Statistics | typeof ConsentKind.Marketing;

export type Choice = Readonly<Record<AskedKind, boolean>>;

export type Consent = Readonly<
    Record<AskedKind, MeasuringChoice> & { map: boolean }
>;

const moment = z.string().refine((text) => !Number.isNaN(Date.parse(text)));

const SavedChoice = z.object({
    categories: z.array(z.string()),
    consentId: z.string().min(1),
    consentTimestamp: moment,
    lastConsentTimestamp: moment,
    revision: z.literal(CHOICE_REVISION),
});

export const NOTHING_CHOSEN: Consent = {
    statistics: MeasuringChoice.NotChosen,
    marketing: MeasuringChoice.NotChosen,
    map: false,
};

let heldConsent: Consent | null = null;

export function readCookie(cookies: string, name: string): string | null {
    const prefix = `${name}=`;
    const entry = cookies
        .split(';')
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith(prefix));
    return entry === undefined ? null : entry.slice(prefix.length);
}

export function decodeCookie(value: string): string | null {
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

function parseJson(text: string | null): unknown {
    try {
        return text === null ? null : JSON.parse(text);
    } catch {
        return null;
    }
}

export function readJsonCookie(cookies: string, name: string): unknown {
    const value = readCookie(cookies, name);
    return value === null ? null : parseJson(decodeCookie(value));
}

function choiceOf(kinds: readonly string[]): Choice {
    return {
        statistics: kinds.includes(ConsentKind.Statistics),
        marketing: kinds.includes(ConsentKind.Marketing),
    };
}

export function readOldChoice(cookies: string): Choice | null {
    const [version, ...kinds] =
        readCookie(cookies, OLD_CHOICE_COOKIE)?.split(OLD_CHOICE_SEPARATOR) ??
        [];
    return version === OLD_CHOICE_VERSION ? choiceOf(kinds) : null;
}

export function readChoice(cookies: string): Choice | null {
    if (readCookie(cookies, CHOICE_COOKIE) === null) {
        return readOldChoice(cookies);
    }
    const saved = SavedChoice.safeParse(readJsonCookie(cookies, CHOICE_COOKIE));
    return saved.success ? choiceOf(saved.data.categories) : null;
}

export function consentOf(choice: Choice | null, map: boolean): Consent {
    if (choice === null) {
        return { ...NOTHING_CHOSEN, map };
    }
    const answer = (isOn: boolean): MeasuringChoice =>
        isOn ? MeasuringChoice.Yes : MeasuringChoice.Refused;
    return {
        statistics: answer(choice.statistics),
        marketing: answer(choice.marketing),
        map,
    };
}

export function readConsent(cookies: string): Consent {
    return consentOf(
        readChoice(cookies),
        readCookie(cookies, MAP_COOKIE) === MAP_ALLOWED,
    );
}

export function holdConsent(consent: Consent | null): void {
    heldConsent = consent;
}

export function currentConsent(): Consent {
    return heldConsent ?? readConsent(document.cookie);
}

export function runsUntilRefused(
    kind: typeof ConsentKind.Statistics,
    consent: Consent = currentConsent(),
): boolean {
    return consent[kind] !== MeasuringChoice.Refused;
}

export function isAllowed(
    kind: AskedKind,
    consent: Consent = currentConsent(),
): boolean {
    return consent[kind] === MeasuringChoice.Yes;
}

export function isMapAllowed(consent: Consent = currentConsent()): boolean {
    return consent.map || isAllowed(ConsentKind.Marketing, consent);
}

export const UNTIL_BROWSER_CLOSES = null;

export function writeCookie(
    name: string,
    value: string,
    secondsKept: number | typeof UNTIL_BROWSER_CLOSES,
): void {
    const period =
        secondsKept === UNTIL_BROWSER_CLOSES ? '' : `; Max-Age=${secondsKept}`;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${value}${period}; Path=/; SameSite=Lax${secure}`;
}
