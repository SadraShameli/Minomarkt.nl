import { useLayoutEffect, useRef } from 'react';

import type { BoardScreen } from './BoardScreen';

export function ScreenPreview({
    isShown = true,
    screen,
}: {
    isShown?: boolean;
    screen: BoardScreen;
}) {
    const frameRef = useRef<HTMLSpanElement>(null);
    const { height, width } = screen.format;

    useLayoutEffect(() => {
        const frame = frameRef.current;
        if (!frame) {
            return;
        }
        const update = (): void =>
            frame.style.setProperty(
                '--mino-tv-preview',
                String(frame.clientWidth / width),
            );
        update();
        const observer = new ResizeObserver(update);
        observer.observe(frame);

        return () => observer.disconnect();
    }, [width]);

    return (
        <span
            aria-hidden="true"
            className="mino-tv-preview"
            data-mino-tv-preview
            ref={frameRef}
            style={{ aspectRatio: `${width} / ${height}` }}
        >
            {isShown ? (
                <div
                    className="mino-tv-surface mino-tv-preview__screen"
                    inert
                    style={{ height, width }}
                >
                    {screen.content}
                </div>
            ) : (
                <span
                    className="mino-tv-preview__skeleton"
                    data-mino-skeleton="box"
                />
            )}
        </span>
    );
}
