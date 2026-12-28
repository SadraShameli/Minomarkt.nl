'use client';

import { useSaidWaiting } from '~/lib/said-waiting';
import { cn } from '~/lib/utils';

import { spinnerLook } from './spinner-look';

export function ButtonWaiting() {
    useSaidWaiting();

    return (
        <span
            aria-hidden
            className={cn(
                spinnerLook,
                'absolute inset-0 m-auto size-[1em] border-2',
            )}
            data-slot="spinner"
        />
    );
}
