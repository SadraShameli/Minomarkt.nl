'use client';

import { RefreshRouteOnSave } from '@payloadcms/live-preview-react';
import { useRouter } from 'next/navigation';

export function LivePreview({ serverUrl }: { readonly serverUrl: string }) {
    const router = useRouter();
    return (
        <RefreshRouteOnSave
            refresh={() => router.refresh()}
            serverURL={serverUrl}
        />
    );
}
