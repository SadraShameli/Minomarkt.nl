import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

import { buttonVariants, waitingLook } from './button-look';
import { ButtonWaiting } from './button-waiting';

export function RetryButton({
    children,
    isRetrying,
    onRetry,
}: {
    readonly children: ReactNode;
    readonly isRetrying: boolean;
    readonly onRetry: () => void;
}) {
    return (
        <button
            aria-busy={isRetrying}
            aria-disabled={isRetrying}
            className={cn(isRetrying && waitingLook, buttonVariants())}
            data-slot="button"
            onClick={onRetry}
            type="button"
        >
            {children}
            {isRetrying && <ButtonWaiting />}
        </button>
    );
}
