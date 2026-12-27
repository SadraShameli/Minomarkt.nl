import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { useIsFetching } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const SAID_AFTER_MS = 700;

export default function WaitingVoice() {
    const { t } = useTranslation('access');
    const isWaiting =
        useIsFetching({
            predicate: ({ state }) => state.status === 'pending',
        }) > 0;
    const [isLong, setIsLong] = useState(false);

    useEffect(() => {
        if (!isWaiting) {
            return undefined;
        }
        const timer = window.setTimeout(setIsLong, SAID_AFTER_MS, true);
        return () => {
            window.clearTimeout(timer);
            setIsLong(false);
        };
    }, [isWaiting]);

    return (
        <p aria-live="polite" className="sr-only">
            {isLong && t('reading.wait')}
        </p>
    );
}

export const config = defineWidgetConfig({
    id: 'waiting-voice',
    zone: 'topbar',
});
