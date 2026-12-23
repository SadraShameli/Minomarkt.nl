import { emit, on } from './events';
import { request } from './request';

export enum ConsentKind {
    Statistics = 'statistics',
    Marketing = 'marketing',
}

export type ConsentChoice = Readonly<Record<ConsentKind, boolean>>;

const YEAR_SECONDS = 365 * 24 * 60 * 60;
const REPLACED_COOKIES = 'cmplz_';
const MAP_ALLOWED = '1';
const VISITOR_COOKIE = '_ga=';

function cookies(): string[] {
    return document.cookie.split(';').map((cookie) => cookie.trim());
}

export function savedChoice(): ConsentChoice | null {
    const { cookie, separator, version } = window.MinoData.consent;
    const prefix = `${cookie}=`;
    const [savedVersion, ...allowed] =
        cookies()
            .find((entry) => entry.startsWith(prefix))
            ?.slice(prefix.length)
            .split(separator) ?? [];

    return savedVersion === version
        ? {
              [ConsentKind.Statistics]: allowed.includes(
                  ConsentKind.Statistics,
              ),
              [ConsentKind.Marketing]: allowed.includes(ConsentKind.Marketing),
          }
        : null;
}

function hasRefusedBefore(): boolean {
    return cookies().includes(window.MinoData.consent.earlierRefusal);
}

export function currentChoice(): ConsentChoice {
    return (
        savedChoice() ?? {
            [ConsentKind.Statistics]: !hasRefusedBefore(),
            [ConsentKind.Marketing]: false,
        }
    );
}

export function isAllowed(kind: ConsentKind): boolean {
    return savedChoice()?.[kind] === true;
}

export function isRefused(kind: ConsentKind): boolean {
    const saved = savedChoice();

    return saved
        ? !saved[kind]
        : kind === ConsentKind.Statistics && hasRefusedBefore();
}

function forgetReplacedCookies(): void {
    for (const entry of cookies()) {
        if (!entry.startsWith(REPLACED_COOKIES)) {
            continue;
        }
        const expired = `${entry.split('=')[0] ?? ''}=; Max-Age=0; Path=/`;
        document.cookie = expired;
        document.cookie = `${expired}; Domain=${location.hostname}`;
    }
}

function writeCookie(name: string, value: string, seconds: number): void {
    document.cookie = `${name}=${value}; Max-Age=${String(seconds)}; Path=/; SameSite=Lax; Secure`;
}

export function isMapAllowed(): boolean {
    const { mapCookie } = window.MinoData.consent;

    return (
        isAllowed(ConsentKind.Marketing) ||
        cookies().includes(`${mapCookie}=${MAP_ALLOWED}`)
    );
}

export function allowMap(): void {
    if (!isMapAllowed()) {
        writeCookie(
            window.MinoData.consent.mapCookie,
            MAP_ALLOWED,
            YEAR_SECONDS,
        );
    }
    emit('mino:map:allowed', {});
}

function withdrawOrders(): void {
    const visitor = cookies()
        .find((entry) => entry.startsWith(VISITOR_COOKIE))
        ?.slice(VISITOR_COOKIE.length);
    if (visitor) {
        void request(
            `${window.MinoData.restRoot}measuring/refusal`,
            () => Promise.resolve(),
            {
                body: JSON.stringify({ visitor }),
                headers: { 'Content-Type': 'application/json' },
                keepalive: true,
                method: 'POST',
            },
        );
    }
}

export function saveChoice(choice: ConsentChoice): void {
    if (!choice[ConsentKind.Statistics]) {
        withdrawOrders();
    }
    const { cookie, mapCookie, separator, version } = window.MinoData.consent;
    const allowed = Object.values(ConsentKind).filter((kind) => choice[kind]);
    const value = [version, ...allowed].join(separator);
    writeCookie(cookie, value, YEAR_SECONDS);
    writeCookie(mapCookie, '', 0);
    forgetReplacedCookies();
    emit('mino:consent:saved', choice);
}

export function onChoiceSaved(run: (choice: ConsentChoice) => void): void {
    on('mino:consent:saved', run);
}

export function whenAllowed(kind: ConsentKind, run: () => void): void {
    if (isAllowed(kind)) {
        run();

        return;
    }
    const stop = on('mino:consent:saved', (choice) => {
        if (choice[kind]) {
            stop();
            run();
        }
    });
}

export function whenMapAllowed(run: () => void): void {
    whenAllowed(ConsentKind.Marketing, run);
    if (!isAllowed(ConsentKind.Marketing)) {
        if (isMapAllowed()) {
            run();
        } else {
            on('mino:map:allowed', run);
        }
    }
}
