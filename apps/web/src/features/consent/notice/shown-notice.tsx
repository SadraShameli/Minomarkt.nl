'use client';

import { AnimatePresence } from 'motion/react';
import type { ComponentProps } from 'react';

import { PlaceBoundary } from '~/components/frame/place-boundary';

import { ConsentNotice } from './cards';

interface ShownNoticeProps extends ComponentProps<typeof ConsentNotice> {
    readonly isShown: boolean;
    readonly onGone: () => void;
}

export function ShownNotice({ isShown, onGone, ...notice }: ShownNoticeProps) {
    return (
        <AnimatePresence onExitComplete={onGone}>
            {isShown && (
                <PlaceBoundary key="notice">
                    <ConsentNotice {...notice} />
                </PlaceBoundary>
            )}
        </AnimatePresence>
    );
}
