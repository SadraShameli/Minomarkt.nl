import type { Metadata } from 'next';

import { missingMetadata } from '~/features/findability';
import { MissingView } from '~/views/missing/missing-view';

export function generateMetadata(): Metadata {
    return missingMetadata();
}

export default function NotFound() {
    return (
        <main>
            <MissingView />
        </main>
    );
}
