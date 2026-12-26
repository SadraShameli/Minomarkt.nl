'use client';

import { RefreshRouteOnSave } from '@payloadcms/live-preview-react';
import { useRouter } from 'next/navigation';

export function LivePreview({ serverUrl }: { readonly serverUrl: string }) {
    const { refresh } = useRouter();
    return <RefreshRouteOnSave refresh={refresh} serverURL={serverUrl} />;
}
