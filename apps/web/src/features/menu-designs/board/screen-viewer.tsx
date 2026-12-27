'use client';

import { useRef, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogTitle,
} from '~/components/ui/dialog';
import { Field, FieldLabel } from '~/components/ui/field';
import { FileType } from '~/features/menu-designs/format/file-type';
import { word } from '~/features/menu-designs/words';

import { useBoard, type ViewedScreens } from './board-context';
import { DownloadPhase, PRINT_KINDS } from './board-state';
import { fileKindName } from './board-words';
import { LARGEST_ZOOM, ZOOM_STEP } from './film-place';
import { CURRENT_SCREEN } from './fly-to-receipt';
import { RoundButton } from './round-button';
import {
    type FilmControls,
    type FilmPosition,
    ScreenFilm,
} from './screen-film';
import { isForTv } from './screens';
import { ThemeChoice } from './theme-choice';

const WINDOW =
    'grid h-[calc(100dvh-16px)] max-h-none w-[calc(100vw-16px)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] rounded-[24px] bg-primary-900 text-white focus-on-dark desktop:h-[calc(100dvh-32px)] desktop:max-h-none desktop:w-[calc(100vw-32px)] desktop:rounded-[36px]';
const ROUND = 'disabled:bg-primary-950 disabled:text-white';
const NUMBER = 'min-w-size-62 text-center text-17 font-bold tabular-nums';

function whereFocusReturns({ first, opener }: ViewedScreens) {
    if (opener.isConnected) {
        return opener;
    }
    const address = CSS.escape(first.design.address);

    return document.querySelector<HTMLElement>(
        `[data-design="${address}"] [${CURRENT_SCREEN}]`,
    );
}

function ViewerContent({ viewed }: { readonly viewed: ViewedScreens }) {
    const { actions, board, download } = useBoard();
    const { first, screens } = viewed;
    const view = useRef<HTMLDivElement>(null);
    const film = useRef<FilmControls>(null);
    const [position, setPosition] = useState<FilmPosition>(() => ({
        index: Math.max(0, screens.indexOf(first)),
        zoom: 1,
    }));
    const { index, zoom } = position;
    const current = screens[index] ?? first;
    const isChosen = board.chosenIds.has(current.id);
    const kinds = isForTv(current.design) ? [FileType.Png] : PRINT_KINDS;

    return (
        <DialogContent
            className={WINDOW}
            finalFocus={() => whereFocusReturns(viewed)}
            initialFocus={view}
            showCloseButton={false}
        >
            <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-space-18 pt-[11px] pr-[9px] pb-[9px] pl-4 desktop:flex desktop:pt-4 desktop:pr-4 desktop:pb-3.5 desktop:pl-7">
                <DialogTitle className="text-[21px] leading-[1.1] desktop:text-[28px] desktop:leading-[1.1] narrow:text-[28px]">
                    {current.design.name} {current.place}
                </DialogTitle>
                <p className="col-start-1 min-h-[1.2em] flex-1 text-[15px] leading-[1.2] desktop:min-h-0 desktop:text-[18px]">
                    {[current.title, word(current.design.sizeWord)]
                        .filter(Boolean)
                        .join(', ')}
                </p>
                <DialogClose
                    render={
                        <RoundButton
                            className="col-start-2 row-span-2 row-start-1"
                            icon={IconName.Close}
                            label={word('screen_close')}
                        />
                    }
                />
            </header>
            <ScreenFilm
                controls={film}
                onMove={setPosition}
                position={position}
                screens={screens}
                view={view}
            />
            <footer
                className="grid grid-cols-[auto_auto] justify-between gap-[9px] px-[9px] pt-[9px] pb-[max(11px,calc(env(safe-area-inset-bottom,0px)-8px))] desktop:flex desktop:flex-wrap desktop:items-center desktop:justify-start desktop:gap-x-7 desktop:gap-y-3 desktop:px-4 desktop:pt-3.5 desktop:pb-4"
                data-messages-above
            >
                <div className="flex items-center gap-1.5">
                    <RoundButton
                        className={ROUND}
                        disabled={index === 0}
                        icon={IconName.Previous}
                        label={word('viewer_previous')}
                        onClick={() => film.current?.step(-1)}
                    />
                    <output className={NUMBER}>
                        {word('card_position', index + 1, screens.length)}
                    </output>
                    <RoundButton
                        className={ROUND}
                        disabled={index === screens.length - 1}
                        icon={IconName.Next}
                        label={word('viewer_next')}
                        onClick={() => film.current?.step(1)}
                    />
                </div>
                <div className="flex items-center gap-1.5">
                    <RoundButton
                        className={ROUND}
                        disabled={zoom <= 1}
                        icon={IconName.Minus}
                        label={word('viewer_smaller')}
                        onClick={() => film.current?.zoomBy(-ZOOM_STEP)}
                    />
                    <button
                        aria-label={`${Math.round(zoom * 100)}%, ${word('viewer_fit')}`}
                        className={`${NUMBER} h-touch`}
                        onClick={() => film.current?.fit()}
                        type="button"
                    >
                        {Math.round(zoom * 100)}%
                    </button>
                    <RoundButton
                        className={ROUND}
                        disabled={zoom >= LARGEST_ZOOM}
                        icon={IconName.Plus}
                        label={word('viewer_larger')}
                        onClick={() => film.current?.zoomBy(ZOOM_STEP)}
                    />
                </div>
                <ThemeChoice
                    className="max-desktop:col-span-full max-desktop:w-auto"
                    isOnDark
                />
                <div className="col-span-full flex items-center gap-[9px] desktop:ml-auto desktop:gap-3">
                    <Field
                        className="mr-auto min-h-touch items-center text-white desktop:mr-3"
                        orientation="horizontal"
                    >
                        <Checkbox
                            checked={isChosen}
                            onCheckedChange={(isWanted) =>
                                isWanted
                                    ? actions.add([current])
                                    : actions.remove([current], current.name)
                            }
                        />
                        <FieldLabel>{word('card_on_receipt')}</FieldLabel>
                    </Field>
                    {kinds.map((kind) => (
                        <Button
                            aria-label={`${word('screen_download')} ${fileKindName(kind)}`}
                            className="pr-space-18 pl-space-14"
                            disabled={download.phase === DownloadPhase.Busy}
                            key={kind}
                            onClick={() =>
                                actions.downloadScreen(current, kind)
                            }
                            size="sm"
                            variant="outline"
                        >
                            <Icon
                                className="size-size-22"
                                name={IconName.Download}
                            />
                            {fileKindName(kind)}
                        </Button>
                    ))}
                </div>
            </footer>
        </DialogContent>
    );
}

export function ScreenViewer() {
    const { actions, viewed } = useBoard();
    const [shown, setShown] = useState(viewed);
    if (viewed !== null && viewed !== shown) {
        setShown(viewed);
    }

    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) {
                    actions.closeViewer();
                }
            }}
            onOpenChangeComplete={(isOpen) => {
                if (!isOpen) {
                    setShown(null);
                }
            }}
            open={viewed !== null}
        >
            {shown && <ViewerContent key={shown.first.id} viewed={shown} />}
        </Dialog>
    );
}
