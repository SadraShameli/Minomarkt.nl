'use client';

import { scriptSource } from '~/lib/script-source';

import { fadePhotos } from './fade-photos';
import { loadNearPhotos } from './load-near';

const SCRIPT =
    typeof window === 'undefined'
        ? `${scriptSource(fadePhotos)}();${scriptSource(loadNearPhotos)}()`
        : '';

export function PhotoScripts({ nonce }: { nonce?: string | undefined }) {
    return (
        <script
            dangerouslySetInnerHTML={{ __html: SCRIPT }}
            nonce={nonce}
            suppressHydrationWarning
        />
    );
}
