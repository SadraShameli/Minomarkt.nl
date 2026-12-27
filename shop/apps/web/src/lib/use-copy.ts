import { type RefObject, useEffect, useRef, useState } from 'react';

const SHOWN_MS = 2500;

export const CopyState = {
    Copied: 'copied',
    Ready: 'ready',
    Selected: 'selected',
} as const;

export type CopyState = (typeof CopyState)[keyof typeof CopyState];

interface Copying {
    readonly copy: () => Promise<void>;
    readonly state: CopyState;
}

async function toClipboard(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

export function useCopy(
    text: string,
    shown: RefObject<HTMLElement | null>,
): Copying {
    const [state, setState] = useState<CopyState>(CopyState.Ready);
    const clock = useRef<number>(undefined);

    useEffect(
        () => () => {
            window.clearTimeout(clock.current);
        },
        [],
    );

    async function copy(): Promise<void> {
        const isCopied = await toClipboard(text);
        if (!isCopied && shown.current) {
            window.getSelection()?.selectAllChildren(shown.current);
        }
        setState(isCopied ? CopyState.Copied : CopyState.Selected);
        window.clearTimeout(clock.current);
        clock.current = window.setTimeout(
            setState,
            SHOWN_MS,
            CopyState.Ready,
        );
    }

    return { copy, state };
}
