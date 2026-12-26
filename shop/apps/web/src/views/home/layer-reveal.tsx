'use client';

import {
    type ComponentProps,
    createContext,
    type RefObject,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';

import { EntranceGate } from '~/components/motion/enter';
import { Reveal, type RevealProps } from '~/components/motion/reveal';

export interface WatchedPart {
    readonly change: (isRevealed: boolean) => void;
    readonly isLate: boolean;
}

export type WatchPart = (
    element: HTMLElement,
    part: WatchedPart,
) => () => void;

export const LayerWatch = createContext<WatchPart | null>(null);

function useRevealed(
    part: RefObject<HTMLElement | null>,
    isLate = false,
): boolean | undefined {
    const watch = useContext(LayerWatch);
    const [isRevealed, setIsRevealed] = useState(false);

    useEffect(
        () =>
            part.current
                ? watch?.(part.current, { change: setIsRevealed, isLate })
                : undefined,
        [isLate, part, watch],
    );

    return watch ? isRevealed : undefined;
}

export function LayerReveal(
    props: Omit<RevealProps, 'isRevealed' | 'ref' | 'startsAtOnce'>,
) {
    const part = useRef<HTMLDivElement>(null);

    return <Reveal {...props} isRevealed={useRevealed(part)} ref={part} />;
}

export function LateEntrance(props: Omit<ComponentProps<'div'>, 'ref'>) {
    const part = useRef<HTMLDivElement>(null);

    return (
        <EntranceGate value={useRevealed(part, true) ?? true}>
            <div {...props} ref={part} />
        </EntranceGate>
    );
}
