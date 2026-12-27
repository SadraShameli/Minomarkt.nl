export const BrevoResult = {
    Accepted: 'accepted',
    Invited: 'invited',
    TryAgain: 'try_again',
    Refused: 'refused',
} as const;

export type BrevoResult = (typeof BrevoResult)[keyof typeof BrevoResult];

export const ContactStanding = {
    Subscribed: 'subscribed',
    Unsubscribed: 'unsubscribed',
    Unknown: 'unknown',
} as const;

export type ContactStanding =
    (typeof ContactStanding)[keyof typeof ContactStanding];

export interface BrevoAnswer {
    readonly result: BrevoResult;
    readonly status: number | null;
    readonly waitSeconds: number | null;
}

export type BrevoReading<Value> =
    | { readonly answer: BrevoAnswer; readonly ok: false }
    | { readonly ok: true; readonly value: Value };

export interface BrevoResponse {
    readonly headers: Pick<Headers, 'get'> | null;
    readonly status: number | null;
}

const REQUEST_TIMEOUT = 408;
const TOO_MANY = 429;
const FIRST_SERVER_FAULT = 500;

const WHOLE_NUMBER = /^\d+$/;

export function isSuccess(status: number | null): boolean {
    return status !== null && status >= 200 && status < 300;
}

function isTemporary(status: number | null): boolean {
    return (
        status === null ||
        status === REQUEST_TIMEOUT ||
        status === TOO_MANY ||
        status >= FIRST_SERVER_FAULT
    );
}

function secondsIn(text: string | null | undefined): number | null {
    const written = text?.trim() ?? '';
    return WHOLE_NUMBER.test(written) ? Number(written) : null;
}

function secondsUntil(date: string | null | undefined): number | null {
    const moment = Date.parse(date ?? '');
    return Number.isNaN(moment)
        ? null
        : Math.max(0, Math.ceil((moment - Date.now()) / 1000));
}

function waitSecondsOf({ headers, status }: BrevoResponse): number | null {
    const retryAfter = headers?.get('retry-after');
    const wait = secondsIn(retryAfter) ?? secondsUntil(retryAfter);
    return wait === null && status === TOO_MANY
        ? secondsIn(headers?.get('x-sib-ratelimit-reset'))
        : wait;
}

export function answerOf(response: BrevoResponse): BrevoAnswer {
    const { status } = response;
    if (isSuccess(status)) {
        return { result: BrevoResult.Accepted, status, waitSeconds: null };
    }
    return isTemporary(status)
        ? {
              result: BrevoResult.TryAgain,
              status,
              waitSeconds: waitSecondsOf(response),
          }
        : { result: BrevoResult.Refused, status, waitSeconds: null };
}

export function unreadable(response: BrevoResponse): BrevoAnswer {
    return isSuccess(response.status)
        ? {
              result: BrevoResult.TryAgain,
              status: response.status,
              waitSeconds: null,
          }
        : answerOf(response);
}
