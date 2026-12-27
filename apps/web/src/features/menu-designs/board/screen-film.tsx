'use client';

import {
    type KeyboardEvent,
    type MouseEvent,
    type RefObject,
    useEffect,
    useEffectEvent,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    type ReactZoomPanPinchContentRef,
    TransformComponent,
    TransformWrapper,
} from 'react-zoom-pan-pinch';

import {
    hasReducedMotion,
    useReducedMotion,
} from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

import {
    allowedZoom,
    FILM_GAP,
    type FilmPage,
    type FilmPlace,
    insideFilm,
    LARGEST_ZOOM,
    layFilm,
    limitsOf,
    nearestPage,
    pageToRest,
    placeOfPage,
    type ViewSize,
    ZOOM_STEP,
    zoomedAt,
} from './film-place';
import { ScreenMark, ScreenPreview } from './screen-preview';
import type { BoardScreen } from './screens';

export interface FilmPosition {
    readonly index: number;
    readonly zoom: number;
}

export interface FilmControls {
    readonly fit: () => void;
    readonly step: (by: number) => void;
    readonly zoomBy: (by: number) => void;
}

interface ScreenFilmProps {
    readonly controls: RefObject<FilmControls | null>;
    readonly onMove: (position: FilmPosition) => void;
    readonly position: FilmPosition;
    readonly screens: readonly BoardScreen[];
    readonly view: RefObject<HTMLDivElement | null>;
}

const MOVE_MS = 320;
const SETTLE_MS = 120;
const DOUBLE_TAP_MS = 300;
const WHEEL_STEP = 0.12;
const PAN_STEP = 80;
const SAME_PLACE = 0.5;
const EXACT = 10_000;
const COMPUTER_ZOOM = 2;
const PHONE_ZOOM = 3;
const PHONE_QUERY = '(width < 801px)';
const PAGE = '[data-film-page]';

const PANS: ReadonlyMap<string, readonly [number, number]> = new Map([
    ['ArrowDown', [0, -PAN_STEP]],
    ['ArrowLeft', [PAN_STEP, 0]],
    ['ArrowRight', [-PAN_STEP, 0]],
    ['ArrowUp', [0, PAN_STEP]],
]);

function holdsZoomKey(keys: string[]): boolean {
    return keys.includes('Control') || keys.includes('Meta');
}

function placeOf({ state }: ReactZoomPanPinchContentRef): FilmPlace {
    return {
        scale: Math.round(state.scale * EXACT) / EXACT,
        x: state.positionX,
        y: state.positionY,
    };
}

function isSamePlace(one: FilmPlace, other: FilmPlace): boolean {
    return (
        one.scale === other.scale &&
        Math.abs(one.x - other.x) < SAME_PLACE &&
        Math.abs(one.y - other.y) < SAME_PLACE
    );
}

function pageUnder(target: EventTarget): null | number {
    const page =
        target instanceof Element ? target.closest<HTMLElement>(PAGE) : null;

    return page ? Number(page.dataset.filmPage) : null;
}

function useViewSize(view: RefObject<HTMLDivElement | null>): null | ViewSize {
    const [size, setSize] = useState<null | ViewSize>(null);

    useLayoutEffect(() => {
        const element = view.current;
        if (!element) {
            return;
        }
        const measure = (): void => {
            const { clientHeight: height, clientWidth: width } = element;
            setSize((past) =>
                width === 0 ||
                height === 0 ||
                (past?.height === height && past.width === width)
                    ? past
                    : { height, width },
            );
        };
        measure();
        const sizes = new ResizeObserver(measure);
        sizes.observe(element);

        return () => sizes.disconnect();
    }, [view]);

    return size;
}

function widthOf(page: FilmPage | undefined): MotionStyle | undefined {
    return page && { '--page-width': `${page.width}px` };
}

export function ScreenFilm({
    controls,
    onMove,
    position,
    screens,
    view,
}: ScreenFilmProps) {
    const size = useViewSize(view);
    const isStill = useReducedMotion();
    const film = useMemo(
        () =>
            size &&
            layFilm(
                screens.map(({ design }) => design.format),
                size,
            ),
        [screens, size],
    );
    const zoomer = useRef<ReactZoomPanPinchContentRef>(null);
    const latest = useRef(position);
    const restingPage = useRef(position.index);
    const move = useRef(0);
    const isMoving = useRef(false);
    const goalZoom = useRef(position.zoom);
    const wasEnlarged = useRef(false);
    const settling = useRef(0);
    const enlargedAt = useRef(0);

    const report = (next: FilmPosition): void => {
        const { index, zoom } = latest.current;
        if (index !== next.index || zoom !== next.zoom) {
            latest.current = next;
            onMove(next);
        }
    };

    const moveTo = (place: FilmPlace, index: number, time = MOVE_MS): void => {
        if (!zoomer.current) {
            return;
        }
        move.current += 1;
        const own = move.current;
        isMoving.current = true;
        goalZoom.current = place.scale;
        wasEnlarged.current = place.scale > 1;
        restingPage.current = index;
        window.clearTimeout(settling.current);
        report({ index, zoom: latest.current.zoom });
        void zoomer.current
            .setTransform(
                place.x,
                place.y,
                place.scale,
                hasReducedMotion() ? 0 : time,
                'easeOutCubic',
            )
            .then(() => {
                if (own === move.current) {
                    isMoving.current = false;
                }
            });
    };

    const settle = (): void => {
        const current = zoomer.current;
        if (!film || !current || isMoving.current) {
            return;
        }
        const { isPanning, isPinching } = current.instance;
        if (isPanning || isPinching) {
            return;
        }
        const place = placeOf(current);
        const scale = allowedZoom(place.scale);
        const index = pageToRest(film, place, {
            from: restingPage.current,
            scale,
            wasEnlarged: wasEnlarged.current,
        });
        const goal =
            scale === 1
                ? placeOfPage(film, index, 1)
                : insideFilm(film, { ...place, scale });
        if (isSamePlace(place, goal)) {
            restingPage.current = index;
            wasEnlarged.current = scale > 1;
        } else {
            moveTo(goal, index);
        }
    };

    const settleSoon = (): void => {
        window.clearTimeout(settling.current);
        settling.current = window.setTimeout(settle, SETTLE_MS);
    };

    const follow = (current: ReactZoomPanPinchContentRef): void => {
        if (!film) {
            return;
        }
        const place = placeOf(current);
        const zoom = Math.round(place.scale * 100) / 100;
        if (isMoving.current) {
            report({ index: latest.current.index, zoom });
            return;
        }
        wasEnlarged.current ||= place.scale > 1;
        report({ index: nearestPage(film, place), zoom });
        settleSoon();
    };

    const takeOver = (): void => {
        isMoving.current = false;
    };

    const wantedZoom = (): number =>
        isMoving.current ? goalZoom.current : latest.current.zoom;

    const goTo = (index: number): void => {
        if (film?.pages[index]) {
            moveTo(placeOfPage(film, index, wantedZoom()), index);
        }
    };

    const zoomTo = (
        wanted: number,
        point?: { readonly x: number; readonly y: number },
    ): void => {
        const current = zoomer.current;
        if (!film || !current) {
            return;
        }
        const scale = allowedZoom(wanted);
        const place = placeOf(current);
        if (scale === place.scale && !isMoving.current) {
            return;
        }
        const { index } = latest.current;
        const middle = {
            x: film.view.width / 2,
            y: film.view.height / 2,
        };
        moveTo(
            zoomedAt(film, place, { index, point: point ?? middle, scale }),
            index,
        );
    };

    const step = (by: number): void => goTo(latest.current.index + by);
    const zoomBy = (by: number): void => zoomTo(wantedZoom() + by);

    useImperativeHandle(controls, () => ({
        fit: () => zoomTo(wantedZoom() > 1 ? 1 : COMPUTER_ZOOM),
        step,
        zoomBy,
    }));

    const standAgain = useEffectEvent(() => {
        if (film) {
            const { index } = latest.current;
            moveTo(placeOfPage(film, index, wantedZoom()), index, 0);
        }
    });

    useLayoutEffect(() => {
        standAgain();
    }, [film]);

    useEffect(
        () => () => {
            window.clearTimeout(settling.current);
        },
        [],
    );

    const click = ({
        clientX,
        clientY,
        currentTarget,
        target,
        timeStamp,
    }: MouseEvent<HTMLElement>): void => {
        const page = pageUnder(target);
        const { index, zoom } = latest.current;
        if (page === null || timeStamp - enlargedAt.current < DOUBLE_TAP_MS) {
            return;
        }
        if (page !== index && zoom === 1) {
            goTo(page);
            return;
        }
        if (zoom > 1) {
            zoomTo(1);
            return;
        }
        const { left, top } = currentTarget.getBoundingClientRect();
        enlargedAt.current = timeStamp;
        zoomTo(
            window.matchMedia(PHONE_QUERY).matches ? PHONE_ZOOM : COMPUTER_ZOOM,
            { x: clientX - left, y: clientY - top },
        );
    };

    const press = (event: KeyboardEvent): void => {
        const { ctrlKey, key, metaKey } = event;
        if (ctrlKey || metaKey) {
            return;
        }
        const pan = PANS.get(key);
        if (key === '+' || key === '=') {
            zoomBy(ZOOM_STEP);
        } else if (key === '-') {
            zoomBy(-ZOOM_STEP);
        } else if (key === '0') {
            zoomTo(1);
        } else if (pan && latest.current.zoom > 1) {
            void zoomer.current?.panBy(...pan, isStill ? 0 : undefined);
        } else if (key === 'ArrowLeft') {
            step(-1);
        } else if (key === 'ArrowRight') {
            step(1);
        } else {
            return;
        }
        event.preventDefault();
    };

    const { index, zoom } = position;
    const isZoomed = zoom > 1;
    const start = film && placeOfPage(film, position.index, 1);

    return (
        <div
            aria-label={screens[index]?.name}
            className="relative mx-2 min-h-0 min-w-0 overflow-hidden rounded-corner-12 focus-visible:rounded-corner-12 focus-visible:-outline-offset-3 desktop:mx-4"
            onClick={click}
            onKeyDown={press}
            onPointerDownCapture={takeOver}
            onWheelCapture={takeOver}
            ref={view}
            role="group"
            tabIndex={0}
        >
            {film && start && (
                <TransformWrapper
                    {...limitsOf(film, zoom)}
                    autoAlignment={{ disabled: true }}
                    disablePadding
                    doubleClick={{ disabled: true }}
                    initialPositionX={start.x}
                    initialPositionY={start.y}
                    maxScale={LARGEST_ZOOM}
                    minScale={1}
                    onPanningStop={settleSoon}
                    onPinchStop={settleSoon}
                    onTransform={follow}
                    panning={{
                        allowLeftClickPan: isZoomed,
                        allowMiddleClickPan: false,
                        allowRightClickPan: false,
                        velocityDisabled: !isZoomed || isStill,
                    }}
                    ref={zoomer}
                    smooth={false}
                    trackPadPanning={{ disabled: false }}
                    wheel={{
                        activationKeys: holdsZoomKey,
                        step: WHEEL_STEP * zoom,
                    }}
                    zoomAnimation={{ disabled: true }}
                >
                    <TransformComponent
                        contentClass="flex w-max items-center"
                        contentStyle={{
                            gap: FILM_GAP,
                            height: film.height,
                            paddingLeft: film.pages[0]?.left,
                            width: film.width,
                        }}
                        disableStyleInjection
                        wrapperClass={cn(
                            'relative size-full touch-none overflow-hidden',
                            isZoomed && 'cursor-grab active:cursor-grabbing',
                        )}
                    >
                        {screens.map((screen, place) => (
                            <figure
                                className={cn(
                                    'relative w-(--page-width) flex-none overflow-hidden rounded-[10px]',
                                    !isZoomed && 'cursor-zoom-in',
                                )}
                                data-film-page={place}
                                key={screen.id}
                                style={widthOf(film.pages[place])}
                            >
                                <ScreenPreview
                                    isShown={Math.abs(place - index) <= 1}
                                    screen={screen}
                                />
                                <ScreenMark screen={screen} />
                            </figure>
                        ))}
                    </TransformComponent>
                </TransformWrapper>
            )}
        </div>
    );
}
