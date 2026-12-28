import { type RefObject, useRef, useState } from 'react';

import { useBackCloses } from '~/lib/use-back-closes';

interface WindowActions {
    readonly close: () => void;
    readonly unmount: () => void;
}

type Modal = boolean | 'trap-focus';

interface WindowRoot<Details extends { readonly isCanceled: boolean }> {
    readonly actionsRef?: RefObject<WindowActions | null> | undefined;
    readonly modal?: Modal | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly onOpenChange?:
        ((open: boolean, details: Details) => void) | undefined;
    readonly open?: boolean | undefined;
}

export function useWindowRoot<
    Details extends { readonly isCanceled: boolean },
>({
    actionsRef,
    defaultOpen = false,
    modal = true,
    onOpenChange,
    open,
}: WindowRoot<Details>) {
    const ownActions = useRef<WindowActions | null>(null);
    const actions = actionsRef ?? ownActions;
    const [seenOpen, setSeenOpen] = useState(defaultOpen);

    useBackCloses(open ?? seenOpen, () => actions.current?.close());

    return {
        actionsRef: actions,
        modal: modal && ('trap-focus' as const),
        onOpenChange: (isOpen: boolean, details: Details) => {
            onOpenChange?.(isOpen, details);
            if (!details.isCanceled) {
                setSeenOpen(isOpen);
            }
        },
    };
}
