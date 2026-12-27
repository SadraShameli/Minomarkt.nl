import { useRef } from 'react';

export function useLatest() {
    const turn = useRef(0);

    function start(): () => boolean {
        turn.current += 1;
        const own = turn.current;
        return () => own === turn.current;
    }

    return { forget: () => void start(), start };
}
