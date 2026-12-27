'use client';

import { useRowLabel } from '@payloadcms/ui';

export function MenuItemLabel() {
    const { data, rowNumber = 0 } = useRowLabel<{ text?: string }>();
    return <>{(data.text ?? '') || `Item ${rowNumber + 1}`}</>;
}
