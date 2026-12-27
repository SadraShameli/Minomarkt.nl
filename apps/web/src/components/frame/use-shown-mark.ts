import { type RefObject, useLayoutEffect } from 'react';

export function useShownMark(
    part: RefObject<HTMLElement | null>,
    name: `data-${string}`,
    value: string | null = '',
): void {
    useLayoutEffect(() => {
        const element = part.current;
        if (element === null || value === null) {
            return undefined;
        }
        element.setAttribute(name, value);
        return () => {
            element.removeAttribute(name);
        };
    }, [name, part, value]);
}
