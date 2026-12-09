import type { ReactNode } from 'react';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { FileType } from '~/scripts/menu-book-tv/format';
import type { MenuDesign } from '~/scripts/menu-book-tv/menu';

import { ScreenCapture, ScreenExport } from '~/scripts/menu-book-tv/export';
import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { useLabels } from '~/scripts/menu-book-tv/menu';
import { Checkbox } from '~/scripts/ui/Checkbox';

import { ScreenActions } from './ScreenActions';
import { useScreenBoard } from './ScreenBoardContext';
import { useScreenPreview } from './ScreenPreviewContext';

const RENDER_MARGIN = '1200px 0px';

export function ScreenFrame({
    children,
    design,
    format,
    screenKey,
    title,
}: {
    children: ReactNode;
    design: MenuDesign;
    format: ScreenFormat;
    screenKey: string;
    title: string;
}) {
    const board = useScreenBoard();
    const labels = useLabels();
    const id = design.screenId(screenKey);
    const stem = design.fileStem(screenKey);
    const visible = board.isVisible(design, id);
    const register = board.register;
    useLayoutEffect(() => register(id), [register, id]);
    const [shown, setShown] = useState(visible);
    if (visible && !shown) {
        setShown(true);
    }
    const [near, setNear] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);
    const captureRef = useRef<HTMLDivElement>(null);
    const screenExport = useMemo(() => new ScreenExport(labels), [labels]);
    const showPreview = useScreenPreview();

    useLayoutEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap) {
            return;
        }
        let applied = -1;
        const update = (): void => {
            const scale = Math.min(1, wrap.clientWidth / format.width);
            if (scale === applied) {
                return;
            }
            applied = scale;
            wrap.style.setProperty('--mino-tv-preview', String(scale));
            wrap.style.setProperty(
                '--mino-tv-frame-h',
                `${format.height * scale}px`,
            );
        };
        update();
        let frame = 0;
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(update);
        });
        observer.observe(wrap);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [format, shown]);

    useEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap || near) {
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setNear(true);
                    observer.disconnect();
                }
            },
            { rootMargin: RENDER_MARGIN },
        );
        observer.observe(wrap);
        return () => observer.disconnect();
    }, [near, shown]);

    if (!shown) {
        return null;
    }

    const capture = (): ScreenCapture | null =>
        captureRef.current &&
        new ScreenCapture(
            captureRef.current,
            format,
            stem,
            design.documentStem,
        );

    const view = (): void => {
        const screen = capture();
        if (screen) {
            showPreview(screen, title);
        }
    };

    const download = (fileTypes: readonly FileType[]): void => {
        const screen = capture();
        if (screen) {
            void screenExport.download(screen, fileTypes);
        }
    };

    return (
        <div className="mino-tv__frame-wrap" hidden={!visible} ref={wrapRef}>
            <div className="mino-tv__frame-head" data-mino-tv-toolbar>
                <Checkbox
                    checked={board.isSelected(id)}
                    onChange={() => board.toggle(id)}
                >
                    {title}
                </Checkbox>
                <div className="mino-tv__frame-actions">
                    <ScreenActions
                        fileTypes={format.fileTypes}
                        onDownload={download}
                        onView={view}
                    />
                </div>
            </div>
            <div className="mino-tv__frame-clip">
                <div
                    className="mino-tv__frame"
                    style={{ height: format.height, width: format.width }}
                >
                    <div
                        data-mino-tv-capture={stem}
                        data-mino-tv-document={design.documentStem}
                        data-mino-tv-format={format.key}
                        ref={captureRef}
                        style={{ height: format.height, width: format.width }}
                    >
                        {(near || board.eager) && children}
                    </div>
                </div>
            </div>
        </div>
    );
}
