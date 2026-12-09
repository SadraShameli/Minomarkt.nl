import { createContext, useContext } from 'react';

import type { ScreenCapture } from '~/scripts/menu-book-tv/export';

import { MissingPreviewError } from '~/scripts/menu-book-tv/errors';

export type ShowScreenPreview = (capture: ScreenCapture, title: string) => void;

export const ScreenPreviewContext = createContext<ShowScreenPreview | null>(
    null,
);

export function useScreenPreview(): ShowScreenPreview {
    const show = useContext(ScreenPreviewContext);
    if (show === null) {
        throw new MissingPreviewError();
    }
    return show;
}
