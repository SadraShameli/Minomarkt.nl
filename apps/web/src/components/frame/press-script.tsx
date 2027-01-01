'use client';

import { scriptSource } from '~/lib/script-source';

import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
    type PressSettings,
    TYPED_FIELD,
} from './keep-presses';

const SETTINGS: PressSettings = {
    missingPartId: MISSING_PART_ID,
    readyEvent: PRESSES_READY,
    typedField: TYPED_FIELD,
};

const SCRIPT =
    typeof window === 'undefined'
        ? `${scriptSource(keepPresses)}(${JSON.stringify(SETTINGS)})`
        : '';

export function PressScript({ nonce }: { nonce?: string | undefined }) {
    return (
        <script
            dangerouslySetInnerHTML={{ __html: SCRIPT }}
            nonce={nonce}
            suppressHydrationWarning
        />
    );
}
