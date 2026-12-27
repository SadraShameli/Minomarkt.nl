'use client';

import { type ComponentProps, useDeferredValue } from 'react';

import { onDemand, useLatePart } from '~/lib/on-demand';

import type { ConfirmDialog } from './confirm-dialog';
import { showMissingPart } from './messages';

const dialog = onDemand(() => import('./confirm-dialog'));

export function LateConfirmDialog(props: ComponentProps<typeof ConfirmDialog>) {
    const { onClose, open } = props;
    useLatePart(dialog, true);
    const loaded = useLatePart(dialog, open, () => {
        onClose();
        showMissingPart();
    });
    const isReady = useDeferredValue(loaded !== null, false);

    return (
        loaded && <loaded.ConfirmDialog {...props} open={open && isReady} />
    );
}
