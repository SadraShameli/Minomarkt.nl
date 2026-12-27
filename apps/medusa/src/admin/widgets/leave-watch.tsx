import { defineWidgetConfig } from '@medusajs/admin-sdk';
import {
    useEffect,
    useEffectEvent,
    useState,
    useSyncExternalStore,
} from 'react';
import { useBlocker, useLocation } from 'react-router-dom';

import { typedForms } from '~/admin/components/access/typed-forms';
import { useAskToLeave } from '~/admin/components/access/use-ask-to-leave';

function keepPage(event: BeforeUnloadEvent): void {
    if (typedForms.isAny() && !document.documentElement.hidden) {
        event.preventDefault();
    }
}

function LeaveBlocker() {
    const { pathname } = useLocation();
    const [page] = useState(pathname);
    const askToLeave = useAskToLeave();
    const blocker = useBlocker(
        ({ nextLocation: { pathname: next } }) =>
            typedForms.isAny() &&
            next !== page &&
            !next.startsWith(`${page}/`),
    );

    const ask = useEffectEvent(async (): Promise<void> => {
        if (await askToLeave()) {
            blocker.proceed?.();
        } else {
            blocker.reset?.();
        }
    });

    useEffect(() => {
        if (blocker.state === 'blocked') {
            void ask();
        }
    }, [blocker.state]);

    useEffect(() => {
        window.addEventListener('beforeunload', keepPage);
        return () => {
            window.removeEventListener('beforeunload', keepPage);
        };
    }, []);

    return null;
}

export default function LeaveWatch() {
    return useSyncExternalStore(typedForms.follow, typedForms.isAny) ? (
        <LeaveBlocker />
    ) : null;
}

export const config = defineWidgetConfig({
    id: 'leave-watch',
    zone: 'topbar',
});
