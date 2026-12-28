import type { Metadata } from 'next';

import { missingMetadata } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { MissingView } from '~/views/missing/missing-view';

export async function generateMetadata(): Promise<Metadata> {
    return missingMetadata(await readInLanguage());
}

export default function MissingPage() {
    return (
        <main>
            <MissingView />
        </main>
    );
}
