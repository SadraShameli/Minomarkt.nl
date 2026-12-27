'use client';

import {
    type ReactNode,
    useEffect,
    useLayoutEffect,
    useState,
} from 'react';

export function LeftPage({ children }: { readonly children: ReactNode }) {
    const [isLeft, setIsLeft] = useState(false);

    useLayoutEffect(() => {
        setIsLeft(false);
    }, []);
    useEffect(
        () => () => {
            setIsLeft(true);
        },
        [],
    );

    return isLeft ? null : children;
}
