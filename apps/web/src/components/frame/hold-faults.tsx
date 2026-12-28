'use client';

import { useLocale, useMessages } from 'next-intl';
import { useEffect } from 'react';

import { holdPageFaults } from '~/lib/i18n/page-faults';

export function HoldFaults() {
    const locale = useLocale();
    const { faults } = useMessages();

    useEffect(() => {
        holdPageFaults({ ...faults, locale });
    }, [faults, locale]);

    return null;
}
