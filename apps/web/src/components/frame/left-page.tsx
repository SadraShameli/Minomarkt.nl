'use client';

import { type ReactNode, useCallback, useEffect, useState } from 'react';

export function LeftPage({ children }: { readonly children: ReactNode }) {
    const [isLeft, setIsLeft] = useState(false);
    const show = useCallback((mark: HTMLSpanElement | null) => {
        if (mark !== null) {
            setIsLeft(false);
        }
    }, []);

    useEffect(
        () => () => {
            setIsLeft(true);
        },
        [],
    );

    return (
        <>
            {!isLeft && children}
            <span hidden ref={show} />
        </>
    );
}
