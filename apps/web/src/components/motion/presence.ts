import { usePresence } from 'motion/react';
import { type RefObject, useEffect, useEffectEvent, useState } from 'react';

export function useLeaving(part: RefObject<Element | null>): boolean {
    const [isPresent, remove] = usePresence();
    const onGone = useEffectEvent(() => remove?.());

    useEffect(() => {
        if (isPresent) {
            return;
        }
        let isBack = false;
        const movements = part.current?.getAnimations() ?? [];
        void Promise.allSettled(movements.map(({ finished }) => finished)).then(
            () => {
                if (!isBack) {
                    onGone();
                }
            },
        );

        return () => {
            isBack = true;
        };
    }, [isPresent, part]);

    return !isPresent;
}

export function useHasChanged(value: string): boolean {
    const [first, setFirst] = useState<string | null>(value);
    const hasChanged = first !== value;
    if (hasChanged && first !== null) {
        setFirst(null);
    }

    return hasChanged;
}
