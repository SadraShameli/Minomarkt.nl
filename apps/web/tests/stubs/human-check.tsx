import { type Ref, useImperativeHandle } from 'react';

import type { HumanCheckHandle } from '~/components/human-check/human-check';

export function HumanCheck({ ref }: { readonly ref: Ref<HumanCheckHandle> }) {
    useImperativeHandle(ref, () => ({
        start: () => undefined,
        takeToken: () => Promise.resolve('token'),
    }));
    return null;
}
