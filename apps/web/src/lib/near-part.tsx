'use client';

import {
    type ComponentType,
    type ReactNode,
    useCallback,
    useState,
} from 'react';

import { onDemand, useLatePart } from './on-demand';

const ONE_SCREEN_AHEAD = '100% 0px';

export function nearPart<Props extends object>(
    ask: () => Promise<ComponentType<Props>>,
): ComponentType<{ readonly children: ReactNode; readonly part: Props }> {
    const source = onDemand(async () => ({ Part: await ask() }));

    return function NearPart({ children: still, part }) {
        const [isNear, setNear] = useState(false);
        const loaded = useLatePart(source, isNear);
        const watch = useCallback((mark: HTMLSpanElement | null) => {
            const place = mark?.previousElementSibling;
            const seen = new IntersectionObserver(
                (entries) => {
                    if (entries.some(({ isIntersecting }) => isIntersecting)) {
                        setNear(true);
                    }
                },
                { rootMargin: ONE_SCREEN_AHEAD },
            );
            if (place) {
                seen.observe(place);
            }
            return () => seen.disconnect();
        }, []);

        return loaded === null ? (
            <>
                {still}
                <span hidden ref={watch} />
            </>
        ) : (
            <loaded.Part {...part} />
        );
    };
}
