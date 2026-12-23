import { emit, on } from './events';

export enum ConsentKind {
    Statistics = 'statistics',
    Marketing = 'marketing',
}

export type ConsentChoice = Readonly<Record<ConsentKind, boolean>>;

const YEAR_SECONDS = 365 * 24 * 60 * 60;
const REPLACED_COOKIES = 'cmplz_';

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

export function currentChoice(): ConsentChoice {
    return (
        savedChoice() ?? {
            [ConsentKind.Statistics]: true,
            [ConsentKind.Marketing]: false,
        }
    );
}

export function isAllowed(kind: ConsentKind): boolean {
    return savedChoice()?.[kind] === true;
}

export function isRefused(kind: ConsentKind): boolean {
    return savedChoice()?.[kind] === false;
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

export function saveChoice(choice: ConsentChoice): void {
    const { cookie, separator, version } = window.MinoData.consent;
    const allowed = Object.values(ConsentKind).filter((kind) => choice[kind]);
    const value = [version, ...allowed].join(separator);
    document.cookie = `${cookie}=${value}; Max-Age=${String(YEAR_SECONDS)}; Path=/; SameSite=Lax; Secure`;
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
