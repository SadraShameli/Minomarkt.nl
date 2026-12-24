import { useEffect, useRef, useState } from 'react';

import { ExportPhase } from '~/scripts/menu-book-tv/export';
import { FileType } from '~/scripts/menu-book-tv/format';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';
import { Checkbox } from '~/scripts/ui/Checkbox';
import { ScrollLock } from '~/scripts/utils';

import type { BoardScreen } from './BoardScreen';

import { useBoard } from './BoardContext';
import { Icon } from './Icon';
import { RoundButton } from './RoundButton';
import { ScreenMark } from './ScreenMark';
import { ScreenPreview } from './ScreenPreview';
import { ThemeChoice } from './ThemeChoice';
import {
    type FilmPosition,
    LARGEST_ZOOM,
    ZOOM_STEP,
    ZoomFilm,
} from './ZoomFilm';

export interface ViewedScreens {
    readonly screens: readonly BoardScreen[];
    readonly first: BoardScreen;
}

export function ScreenViewer({
    onClose,
    viewed,
}: {
    onClose: () => void;
    viewed: ViewedScreens;
}) {
    const labels = useLabels();
    const { actions, board, job, selection } = useBoard();
    const { first, screens } = viewed;
    const dialogRef = useRef<HTMLDialogElement>(null);
    const viewRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const filmRef = useRef<ZoomFilm | null>(null);
    const [{ index, zoom }, setPosition] = useState<FilmPosition>({
        index: Math.max(0, screens.indexOf(first)),
        zoom: 1,
    });
    const last = screens.length - 1;
    const current = screens[Math.min(index, last)] ?? first;
    const isBusy = job.phase === ExportPhase.Busy;
    const isPaged = current.format.page !== null;

    useEffect(() => {
        const dialog = dialogRef.current;
        const view = viewRef.current;
        const track = trackRef.current;
        if (!dialog || !view || !track) {
            return;
        }
        const lock = new ScrollLock(dialog);
        dialog.showModal();
        lock.lock();
        const film = new ZoomFilm(
            view,
            track,
            screens.map(({ format }) => format),
            Math.max(0, screens.indexOf(first)),
            setPosition,
        );
        filmRef.current = film;
        view.focus({ preventScroll: true });

        return () => {
            film.destroy();
            lock.release();
            dialog.close();
        };
    }, [first, screens]);

    return (
        <dialog
            aria-label={current.name}
            className="mino-screen-viewer"
            onClick={(event) => {
                if (event.target === dialogRef.current) {
                    onClose();
                }
            }}
            onClose={onClose}
            ref={dialogRef}
        >
            <header className="mino-screen-viewer__head">
                <h2 className="mino-screen-viewer__title">
                    {current.design.title} {current.place}
                </h2>
                <p className="mino-screen-viewer__name">
                    {[current.title, labels.text(current.format.sizeLabel)]
                        .filter((part) => part !== '')
                        .join(', ')}
                </p>
                <RoundButton
                    icon="close"
                    label={labels.text(MenuLabel.ScreenClose)}
                    onClick={onClose}
                />
            </header>
            <div className="mino-zoom-film" ref={viewRef} tabIndex={0}>
                <div className="mino-zoom-film__track" ref={trackRef}>
                    {screens.map((screen, position) => (
                        <figure
                            className="mino-zoom-film__page"
                            key={screen.id}
                        >
                            <ScreenPreview
                                isShown={Math.abs(position - index) <= 1}
                                screen={screen}
                            />
                            <ScreenMark screen={screen} />
                        </figure>
                    ))}
                </div>
            </div>
            <footer className="mino-screen-viewer__foot">
                <div className="mino-screen-viewer__steps">
                    <RoundButton
                        icon="previous"
                        isDisabled={index === 0}
                        label={labels.text(MenuLabel.ViewerPrevious)}
                        onClick={() => filmRef.current?.step(-1)}
                    />
                    <output className="mino-screen-viewer__place">
                        {labels.fill(
                            MenuLabel.CardPosition,
                            index + 1,
                            screens.length,
                        )}
                    </output>
                    <RoundButton
                        icon="next"
                        isDisabled={index === last}
                        label={labels.text(MenuLabel.ViewerNext)}
                        onClick={() => filmRef.current?.step(1)}
                    />
                </div>
                <div className="mino-screen-viewer__steps mino-screen-viewer__steps--zoom">
                    <RoundButton
                        icon="minus"
                        isDisabled={zoom <= 1}
                        label={labels.text(MenuLabel.ViewerSmaller)}
                        onClick={() => filmRef.current?.zoomBy(-ZOOM_STEP)}
                    />
                    <button
                        aria-label={labels.text(MenuLabel.ViewerFit)}
                        className="mino-screen-viewer__zoom"
                        onClick={() => filmRef.current?.fit()}
                        type="button"
                    >
                        {Math.round(zoom * 100)}%
                    </button>
                    <RoundButton
                        icon="plus"
                        isDisabled={zoom >= LARGEST_ZOOM}
                        label={labels.text(MenuLabel.ViewerLarger)}
                        onClick={() => filmRef.current?.zoomBy(ZOOM_STEP)}
                    />
                </div>
                <ThemeChoice className="mino-theme-choice--dark" />
                <div className="mino-screen-viewer__actions">
                    <Checkbox
                        checked={board.isChosen(current)}
                        onChange={() =>
                            board.isChosen(current)
                                ? actions.remove([current], current.name)
                                : selection.add([current.id])
                        }
                    >
                        {labels.text(MenuLabel.CardOnReceipt)}
                    </Checkbox>
                    {(isPaged ? FileType.printable : [FileType.Png]).map(
                        (type) => (
                            <button
                                aria-label={`${labels.text(MenuLabel.ScreenDownload)} ${type.label}`}
                                className="mino-action mino-action--white mino-action--compact mino-screen-viewer__download"
                                disabled={isBusy}
                                key={type.extension}
                                onClick={() =>
                                    actions.downloadScreen(current, [type])
                                }
                                type="button"
                            >
                                <Icon name="download" />
                                {type.label}
                            </button>
                        ),
                    )}
                </div>
            </footer>
        </dialog>
    );
}
