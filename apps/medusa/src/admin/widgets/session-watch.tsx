import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { toast } from '@medusajs/ui';
import { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { pagePerson } from '~/admin/components/access/page-person';

const UNAUTHORIZED = 401;
const FIELD =
    'input:not([type="search"]), select, textarea, [role="checkbox"], [role="combobox"], [role="radio"], [role="switch"]';
const KEEPS_NOTHING = '[data-keeps-nothing]';
const EVENTS = ['focus', 'pageshow', 'popstate'] as const;

async function readStaffId(): Promise<string | null | undefined> {
    try {
        const answer = await fetch('/admin/shop/me', {
            credentials: 'include',
        });
        if (answer.status === UNAUTHORIZED) {
            return null;
        }
        return answer.ok
            ? StaffPerson.parse(await answer.json()).id
            : undefined;
    } catch (error) {
        console.warn('The dashboard could not check who is signed in', error);
        return undefined;
    }
}

function startAgain(): void {
    document.documentElement.hidden = true;
    window.location.reload();
}

export default function SessionWatch() {
    const { t } = useTranslation('access');
    const isLooking = useRef(false);
    const changedField = useRef<Element | null>(null);

    const look = useEffectEvent(async (): Promise<void> => {
        if (isLooking.current) {
            return;
        }
        isLooking.current = true;
        const current = await readStaffId();
        isLooking.current = false;
        if (current === undefined || pagePerson.isStill(current)) {
            return;
        }
        if (changedField.current?.isConnected) {
            toast.warning(t('session.ended'), {
                action: {
                    altText: t('session.signIn'),
                    label: t('session.signIn'),
                    onClick: startAgain,
                },
                duration: Infinity,
                id: 'session-ended',
            });
            return;
        }
        startAgain();
    });

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        const lookNow = (): void => {
            void look();
        };
        const see = (): void => {
            if (document.visibilityState === 'visible') {
                lookNow();
            }
        };
        const stopWatching = pagePerson.watch(lookNow);
        const noteChange = ({ target }: Event): void => {
            const field =
                target instanceof Element ? target.closest(FIELD) : null;
            if (field && !field.closest(KEEPS_NOTHING)) {
                changedField.current = field;
            }
        };
        for (const event of EVENTS) {
            window.addEventListener(event, see, { signal });
        }
        document.addEventListener('visibilitychange', see, { signal });
        document.addEventListener('click', noteChange, {
            capture: true,
            signal,
        });
        document.addEventListener('input', noteChange, { signal });
        see();
        return () => {
            stopWatching();
            ended.abort();
        };
    }, []);

    return null;
}

export const config = defineWidgetConfig({
    id: 'session-watch',
    zone: 'topbar',
});
