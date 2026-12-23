export enum Patience {
    Quiet = 10_000,
    Usual = 20_000,
    Form = 30_000,
}

const TOO_MANY_REQUESTS = 429;
const SERVER_FAILURE = 500;

export function assertServed({ status, url }: Response): void {
    if (status === TOO_MANY_REQUESTS || status >= SERVER_FAILURE) {
        throw new Error(`${url} answered ${String(status)}`);
    }
}

export class TooSlowError extends Error {
    public constructor(address: string) {
        super(`No answer in time from ${address}`);
        this.name = 'TooSlowError';
    }
}

interface RequestOptions extends RequestInit {
    patience?: Patience;
}

export async function request<T>(
    address: string | URL,
    read: (response: Response) => Promise<T>,
    { patience = Patience.Usual, signal, ...options }: RequestOptions = {},
): Promise<T> {
    const stop = new AbortController();
    const giveUp = (): void => stop.abort(signal?.reason);
    if (signal?.aborted) {
        giveUp();
    }
    signal?.addEventListener('abort', giveUp, { once: true });
    const timer = window.setTimeout(
        () => stop.abort(new TooSlowError(String(address))),
        patience,
    );

    try {
        return await read(
            await fetch(address, { ...options, signal: stop.signal }),
        );
    } catch (error) {
        throw stop.signal.reason instanceof TooSlowError
            ? stop.signal.reason
            : error;
    } finally {
        window.clearTimeout(timer);
        signal?.removeEventListener('abort', giveUp);
    }
}

export async function requestJson(
    address: string | URL,
    options: RequestOptions = {},
): Promise<{ response: Response; payload: unknown }> {
    return request(
        address,
        async (response) => ({ payload: await response.json(), response }),
        options,
    );
}

export function failureText(error: unknown): string {
    const { i18n } = window.MinoData;

    return error instanceof TooSlowError ||
        (error instanceof Error && error.cause instanceof TooSlowError)
        ? i18n.tooSlow
        : i18n.error;
}
