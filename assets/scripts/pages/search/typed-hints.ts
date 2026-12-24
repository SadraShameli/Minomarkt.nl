import { MOTION_QUERY } from '~/scripts/utils';

import type { Magnifier } from './magnifier';

interface Hint {
    word: string;
    drawing: string;
}

const INPUT_SELECTOR = '[data-mino-search-hints]';
const USES = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];
const EMPTY = ' ';
const REST = 2400;
const LETTER_IN = 62;
const LETTER_OUT = 28;

function readHints(json: string | undefined): Hint[] {
    const parsed: unknown = json === undefined ? null : JSON.parse(json);

    return Array.isArray(parsed)
        ? parsed.filter(
              (hint): hint is Hint =>
                  typeof hint === 'object' &&
                  hint !== null &&
                  typeof Reflect.get(hint, 'word') === 'string' &&
                  typeof Reflect.get(hint, 'drawing') === 'string',
          )
        : [];
}

function pause(duration: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const end = (): void => {
            window.clearTimeout(timer);
            signal.removeEventListener('abort', end);
            resolve();
        };
        const timer = window.setTimeout(end, duration);
        signal.addEventListener('abort', end);
    });
}

class TypedHints {
    private readonly used = new AbortController();

    private readonly placeholder: string;

    public constructor(
        private readonly input: HTMLInputElement,
        private readonly hints: readonly Hint[],
        private readonly magnifier: Magnifier | null,
    ) {
        this.placeholder = input.placeholder;
        const stop = (): void => this.stop();
        const options = {
            capture: true,
            passive: true,
            signal: this.used.signal,
        };
        for (const use of USES) {
            window.addEventListener(use, stop, options);
        }
        input.addEventListener('focus', stop, options);
        input.addEventListener('input', stop, options);
    }

    public async start(): Promise<void> {
        const { signal } = this.used;
        for (let turn = 1; !signal.aborted; turn += 1) {
            await pause(REST, signal);
            const hint = this.hints[turn % this.hints.length];
            if (hint && !signal.aborted && !document.hidden) {
                await this.type(hint, signal);
            }
        }
    }

    private async type(hint: Hint, signal: AbortSignal): Promise<void> {
        while (this.input.placeholder !== EMPTY && !signal.aborted) {
            this.input.placeholder =
                this.input.placeholder.slice(0, -1) || EMPTY;
            await pause(LETTER_OUT, signal);
        }
        if (signal.aborted) {
            return;
        }

        void this.magnifier?.show(hint.drawing);
        for (let length = 1; length <= hint.word.length; length += 1) {
            this.input.placeholder = hint.word.slice(0, length);
            await pause(LETTER_IN, signal);
            if (signal.aborted) {
                return;
            }
        }
    }

    private stop(): void {
        this.used.abort();
        this.input.placeholder = this.placeholder;
    }
}

export function typeHints(
    root: HTMLElement,
    magnifier: Magnifier | null,
): void {
    const input = root.querySelector<HTMLInputElement>(INPUT_SELECTOR);
    const hints = readHints(input?.dataset.minoSearchHints);
    if (
        !input ||
        hints.length === 0 ||
        input.value !== '' ||
        document.activeElement === input ||
        !window.matchMedia(MOTION_QUERY).matches
    ) {
        return;
    }

    void new TypedHints(input, hints, magnifier).start();
}
