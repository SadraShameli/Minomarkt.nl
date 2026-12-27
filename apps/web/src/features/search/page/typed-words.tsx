'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';

const LONGEST_MOVEMENT_MS = 5000;
const FIRST_REST_MS = 800;
const REST_MS = 1100;
const LETTER_IN_MS = 62;
const LETTER_OUT_MS = 28;
const NOTHING = ' ';
const USES = [
    'focusin',
    'input',
    'keydown',
    'pointerdown',
    'scroll',
    'touchstart',
    'wheel',
] as const;

interface TypedWords {
    readonly isOn: boolean;
    readonly onWord: (place: number) => void;
    readonly start: string;
    readonly words: readonly string[];
}

export function useTypedWords({
    isOn,
    onWord,
    start,
    words,
}: TypedWords): string {
    const [shown, setShown] = useState(start);
    const tellWord = useEffectEvent(onWord);

    useEffect(() => {
        const field = document.activeElement;
        if (!isOn || hasReducedMotion() || field instanceof HTMLInputElement) {
            return undefined;
        }
        const used = new AbortController();
        const { signal } = used;
        let timer: ReturnType<typeof setTimeout> | undefined;

        function stop(): void {
            clearTimeout(timer);
            used.abort();
            setShown(start);
        }

        function rest(duration: number): Promise<void> {
            return new Promise((resolve) => {
                timer = setTimeout(resolve, duration);
            });
        }

        async function type(): Promise<void> {
            let text = start;
            await rest(FIRST_REST_MS);
            for (const [place, word] of words.entries()) {
                while (text !== NOTHING) {
                    text = text.slice(0, -1) || NOTHING;
                    setShown(text);
                    await rest(LETTER_OUT_MS);
                }
                tellWord(place);
                for (let length = 1; length <= word.length; length += 1) {
                    text = word.slice(0, length);
                    setShown(text);
                    await rest(LETTER_IN_MS);
                }
                await rest(REST_MS);
            }
        }

        const end = setTimeout(stop, FIRST_REST_MS + LONGEST_MOVEMENT_MS);
        signal.addEventListener('abort', () => clearTimeout(end));
        for (const use of USES) {
            window.addEventListener(use, stop, {
                capture: true,
                passive: true,
                signal,
            });
        }
        void type();
        return stop;
    }, [isOn, start, words]);

    return shown;
}
