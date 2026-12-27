'use client';

import { Spinner } from '~/components/ui/spinner';
import { useSaidWaiting } from '~/lib/moving';

export function ButtonWaiting() {
    useSaidWaiting();

    return (
        <Spinner
            aria-hidden
            aria-label={undefined}
            className="absolute inset-0 m-auto size-[1em] border-2"
            role="presentation"
        />
    );
}
