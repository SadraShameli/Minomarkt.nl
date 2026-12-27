export class Queue {
    readonly #places: number;
    readonly #waiting: (() => void)[] = [];
    #running = 0;

    constructor(places: number) {
        this.#places = places;
    }

    async run<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
        await this.#takePlace(signal);
        if (signal.aborted) {
            this.#freePlace();
            throw signal.reason;
        }
        const result = work().finally(() => this.#freePlace());
        return untilAborted(signal, result);
    }

    async #takePlace(signal: AbortSignal): Promise<void> {
        signal.throwIfAborted();
        if (this.#running < this.#places) {
            this.#running += 1;
            return;
        }
        await new Promise<void>((resolve, reject) => {
            const start = (): void => {
                signal.removeEventListener('abort', leave);
                resolve();
            };
            const leave = (): void => {
                this.#waiting.splice(this.#waiting.indexOf(start), 1);
                reject(reasonOf(signal));
            };
            signal.addEventListener('abort', leave, { once: true });
            this.#waiting.push(start);
        });
    }

    #freePlace(): void {
        const next = this.#waiting.shift();
        if (next) {
            next();
            return;
        }
        this.#running -= 1;
    }
}

function reasonOf({ reason }: AbortSignal): Error {
    return reason instanceof Error
        ? reason
        : new Error('The request was stopped', { cause: reason });
}

function untilAborted<T>(signal: AbortSignal, result: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        const stop = (): void => reject(reasonOf(signal));
        signal.addEventListener('abort', stop, { once: true });
        result
            .then(resolve, reject)
            .finally(() => signal.removeEventListener('abort', stop));
    });
}
