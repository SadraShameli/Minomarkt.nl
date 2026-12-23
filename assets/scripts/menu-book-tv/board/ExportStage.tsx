import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';

import { EmptyCaptureError } from '~/scripts/menu-book-tv/errors';
import {
    type ExportJob,
    ScreenCapture,
    whenLoaded,
} from '~/scripts/menu-book-tv/export';

import type { BoardScreen } from './BoardScreen';

const PAINT_MS = 30;

export function ExportStage({ job }: { job: ExportJob }) {
    const elementRef = useRef<HTMLDivElement>(null);
    const [screen, setScreen] = useState<BoardScreen | null>(null);

    useEffect(
        () =>
            job.attach(async (next, signal) => {
                flushSync(() => setScreen(next));
                try {
                    const element = elementRef.current;
                    if (!element) {
                        throw new EmptyCaptureError(next.stem);
                    }
                    await Promise.allSettled(
                        Array.from(element.querySelectorAll('img'), whenLoaded),
                    );
                    await new Promise((resolve) => {
                        window.setTimeout(resolve, PAINT_MS);
                    });

                    return await new ScreenCapture(
                        element,
                        next.format,
                        next.stem,
                    ).png(signal);
                } finally {
                    flushSync(() => setScreen(null));
                }
            }),
        [job],
    );

    return (
        screen &&
        createPortal(
            <div aria-hidden="true" className="mino-tv-stage" inert>
                <div
                    className="mino-tv-surface"
                    key={screen.id}
                    ref={elementRef}
                    style={{
                        height: screen.format.height,
                        width: screen.format.width,
                    }}
                >
                    {screen.content}
                </div>
            </div>,
            document.body,
        )
    );
}
