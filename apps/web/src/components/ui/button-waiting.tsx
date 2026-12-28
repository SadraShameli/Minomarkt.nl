'use client';

import { spinnerLook } from '~/components/ui/spinner';
import { useSaidWaiting } from '~/lib/moving';
import { cn } from '~/lib/utils';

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
