import type { Id } from '@minomarkt/shared/shapes/basics';
import { useEffect, useState } from 'react';

import { useCart } from '~/features/cart/cart-provider';
import { useVisitor } from '~/features/menu';

import { hasOrderedBefore } from './ordered-before';
import { type WelcomeState, welcomeState } from './welcome-state';

export function useWelcomeState(): WelcomeState {
    const { cart } = useCart();
    const { customerId } = useVisitor();
    const [usedBy, setUsedBy] = useState<Id | null>(null);

    useEffect(() => {
        if (customerId === null) {
            return undefined;
        }
        let isLeft = false;
        hasOrderedBefore().then(
            (answer) => {
                if (!isLeft) {
                    setUsedBy(answer ? customerId : null);
                }
            },
            (error: unknown) => {
                reportError(error);
            },
        );
        return () => {
            isLeft = true;
        };
    }, [customerId]);

    return welcomeState({
        hasOrderedBefore: customerId !== null && usedBy === customerId,
        isApplied: cart?.welcome.applied ?? false,
    });
}
