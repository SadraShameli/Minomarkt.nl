'use client';

import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { BarEdge } from './use-bar-room';
import { useShownMark } from './use-shown-mark';

interface EdgeHolder {
    readonly edge: BarEdge | null;
    readonly setEdge: (edge: BarEdge | null) => void;
}

const Holder = createContext<EdgeHolder>({
    edge: null,
    setEdge: () => undefined,
});

export function FooterEdgeProvider({ children }: { children: ReactNode }) {
    const [edge, setEdge] = useState<BarEdge | null>(null);
    const holder = useMemo(() => ({ edge, setEdge }), [edge]);

    return <Holder value={holder}>{children}</Holder>;
}

export function useFooterEdge(): BarEdge | null {
    return useContext(Holder).edge;
}

export function FooterEdge({ footerTop, heldHeight }: BarEdge) {
    const { setEdge } = useContext(Holder);
    const mark = useRef<HTMLSpanElement>(null);
    useShownMark(mark, 'data-footer-layer');

    useEffect(() => {
        setEdge({ footerTop, heldHeight });

        return () => setEdge(null);
    }, [footerTop, heldHeight, setEdge]);

    return <span data-footer-layer="" hidden ref={mark} />;
}
