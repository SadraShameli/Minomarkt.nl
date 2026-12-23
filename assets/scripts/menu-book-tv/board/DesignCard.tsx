import clsx from 'clsx';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';
import { MOTION_QUERY } from '~/scripts/utils';

import type { BoardScreen } from './BoardScreen';
import type { DesignScreens } from './DesignScreens';

import { useBoard } from './BoardContext';
import { BoardWords } from './BoardWords';
import { flyToReceipt } from './flyToReceipt';
import { Icon } from './Icon';
import { RoundButton } from './RoundButton';
import { ScreenMark } from './ScreenMark';
import { ScreenPreview } from './ScreenPreview';

const RENDER_MARGIN = '900px 0px';
const ARROWS: ReadonlyMap<string, number> = new Map([
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
]);

export function DesignCard({
    design,
    isLying,
}: {
    design: DesignScreens;
    isLying: boolean;
}) {
    const labels = useLabels();
    const words = new BoardWords(labels);
    const { actions, board, selection } = useBoard();
    const cardRef = useRef<HTMLElement>(null);
    const filmRef = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(0);
    const [isNear, setIsNear] = useState(false);
    const [seen, setSeen] = useState<ReadonlySet<number>>(new Set([0]));
    const indexRef = useRef(0);
    const { screens } = design;
    const last = screens.length - 1;
    const current = screens[Math.min(index, last)];
    const chosen = board.chosenOf(design);
    const isWhole = chosen.length === screens.length;

    useEffect(() => {
        const card = cardRef.current;
        if (!card) {
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some(({ isIntersecting }) => isIntersecting)) {
                    setIsNear(true);
                    observer.disconnect();
                }
            },
            { rootMargin: RENDER_MARGIN },
        );
        observer.observe(card);

        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const film = filmRef.current;
        if (!film) {
            return;
        }
        const observer = new ResizeObserver(() =>
            film.scrollTo({
                behavior: 'instant',
                left: film.clientWidth * indexRef.current,
            }),
        );
        observer.observe(film);

        return () => observer.disconnect();
    }, []);

    if (current === undefined) {
        return null;
    }

    const showIndex = (next: number): void => {
        indexRef.current = next;
        setIndex(next);
        setSeen((past) => new Set([...past, next - 1, next, next + 1]));
    };
    const follow = (): void => {
        const film = filmRef.current;
        if (film && film.clientWidth > 0) {
            const next = Math.round(film.scrollLeft / film.clientWidth);
            if (next !== indexRef.current) {
                showIndex(next);
            }
        }
    };
    const go = (step: number): void => {
        const film = filmRef.current;
        const next = Math.min(last, Math.max(0, index + step));
        setSeen((past) => new Set([...past, next]));
        film?.scrollTo({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            left: film.clientWidth * next,
        });
    };
    const steer = (event: KeyboardEvent): void => {
        const step = ARROWS.get(event.key);
        if (step !== undefined) {
            event.preventDefault();
            go(step);
            filmRef.current?.children[Math.min(last, Math.max(0, index + step))]
                ?.querySelector('button')
                ?.focus({ preventScroll: true });
        }
    };
    const add = (added: readonly BoardScreen[]): void => {
        flyToReceipt(cardRef.current);
        selection.add(added.map(({ id }) => id));
    };
    const isCurrentChosen = board.isChosen(current);

    return (
        <article
            className={clsx(
                'mino-design-card',
                `mino-design-card--${design.format.page === null ? 'screen' : design.format.isWide ? 'wide' : 'sheet'}`,
                isLying && 'mino-design-card--lying',
                isWhole && 'mino-design-card--whole',
                chosen.length > 0 && !isWhole && 'mino-design-card--part',
            )}
            data-mino-design={design.key}
            data-mino-enter="card"
            ref={cardRef}
        >
            <header className="mino-design-card__head">
                <h3 className="mino-design-card__title">
                    {design.title}
                    {isWhole && (
                        <span className="mino-design-card__check">
                            <Icon name="check" />
                            <span className="visually-hidden">
                                {labels.text(MenuLabel.CardOnReceipt)}
                            </span>
                        </span>
                    )}
                </h3>
                <p className="mino-design-card__size">
                    {words.size(design).map((part) => (
                        <span className="mino-design-card__fact" key={part}>
                            {part}{' '}
                        </span>
                    ))}
                </p>
            </header>
            <div
                className="mino-design-card__film"
                onKeyDown={steer}
                onScroll={follow}
                ref={filmRef}
            >
                {screens.map((screen, position) => (
                    <div className="mino-design-card__page" key={screen.id}>
                        <button
                            aria-label={labels.fill(
                                MenuLabel.ScreenView,
                                screen.name,
                            )}
                            className="mino-design-card__view"
                            data-mino-tv-current={
                                position === index ? '' : undefined
                            }
                            onClick={() => actions.view(screens, screen)}
                            tabIndex={position === index ? undefined : -1}
                            type="button"
                        >
                            <ScreenPreview
                                isShown={isNear && seen.has(position)}
                                screen={screen}
                            />
                            <ScreenMark screen={screen} />
                        </button>
                    </div>
                ))}
            </div>
            <div className="mino-design-card__foot">
                {last > 0 && (
                    <>
                        <div className="mino-design-card__steps">
                            <RoundButton
                                icon="previous"
                                isDisabled={index === 0}
                                label={labels.fill(
                                    MenuLabel.CardPrevious,
                                    design.title,
                                )}
                                onClick={() => go(-1)}
                            />
                            <p
                                aria-live="polite"
                                className="mino-design-card__place"
                            >
                                <strong className="mino-design-card__number">
                                    {labels.fill(
                                        MenuLabel.CardPosition,
                                        current.position,
                                        current.total,
                                    )}
                                </strong>
                                <span className="mino-design-card__name">
                                    {current.title}
                                </span>
                            </p>
                            <RoundButton
                                icon="next"
                                isDisabled={index === last}
                                label={labels.fill(
                                    MenuLabel.CardNext,
                                    design.title,
                                )}
                                onClick={() => go(1)}
                            />
                        </div>
                        <div
                            aria-hidden="true"
                            className="mino-design-card__dashes"
                        >
                            {screens.map((screen, position) => (
                                <span
                                    className={clsx(
                                        'mino-design-card__dash',
                                        position === index &&
                                            'mino-design-card__dash--current',
                                        board.isChosen(screen) &&
                                            'mino-design-card__dash--chosen',
                                    )}
                                    key={screen.id}
                                />
                            ))}
                        </div>
                    </>
                )}
                {design.leftOut.length > 0 && (
                    <p className="mino-design-card__left-out">
                        {words.leftOut(design)}
                    </p>
                )}
                <div className="mino-design-card__actions">
                    <button
                        className="mino-action mino-action--soft mino-action--compact mino-design-card__add"
                        onClick={() =>
                            isWhole
                                ? actions.remove(screens, design.title)
                                : add(screens)
                        }
                        type="button"
                    >
                        {isWhole
                            ? labels.text(MenuLabel.CardRemove)
                            : words.addAll(design)}
                    </button>
                    {last > 0 && (
                        <button
                            className="mino-action mino-action--link mino-design-card__one"
                            onClick={() =>
                                isCurrentChosen
                                    ? actions.remove([current], current.name)
                                    : add([current])
                            }
                            type="button"
                        >
                            <span className="mino-underline">
                                {words.one(design, isCurrentChosen)}
                            </span>
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
}
