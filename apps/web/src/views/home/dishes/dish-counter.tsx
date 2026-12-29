import { useTranslations } from 'next-intl';
import {
    type PointerEvent,
    type ReactNode,
    useEffect,
    useEffectEvent,
    useRef,
} from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { Toggle } from '~/components/ui/toggle';
import { Link } from '~/lib/i18n/navigation';
import type { DishGroup } from '~/views/home/dish-groups';

import { drawingRoom } from './drawing-room';

const MOUSE = 'mouse';
const REACH = 190;

export function DishCounter({
    chosen,
    drawings,
    groups,
    onChoose,
    onNear,
}: {
    readonly chosen: string;
    readonly drawings: readonly ReactNode[];
    readonly groups: readonly DishGroup[];
    readonly onChoose: (key: string) => void;
    readonly onNear: () => void;
}) {
    const t = useTranslations('common.views');
    const row = useRef<HTMLDivElement>(null);
    const lastPlace = useRef<Pick<MouseEvent, 'clientX' | 'clientY'>>(null);

    const bringToMiddle = (button: HTMLElement | null | undefined): void => {
        const list = row.current;
        if (list && button) {
            list.scrollTo({
                behavior: hasReducedMotion() ? 'instant' : 'smooth',
                left:
                    button.offsetLeft -
                    (list.clientWidth - button.offsetWidth) / 2,
            });
        }
    };
    const showChosen = useEffectEvent(() =>
        bringToMiddle(
            row.current?.querySelector<HTMLElement>('[aria-pressed="true"]'),
        ),
    );
    useEffect(() => {
        showChosen();
    }, [chosen]);

    useEffect(() => {
        const follow = ({ clientX, clientY }: MouseEvent): void => {
            lastPlace.current = { clientX, clientY };
        };
        window.addEventListener('pointermove', follow, { passive: true });
        return () => window.removeEventListener('pointermove', follow);
    }, []);

    const pointAt = (
        { clientX, clientY, pointerType }: PointerEvent,
        key: string,
    ): void => {
        const last = lastPlace.current;
        const hasMoved =
            last !== null &&
            (last.clientX !== clientX || last.clientY !== clientY);
        if (pointerType === MOUSE && hasMoved) {
            onChoose(key);
        }
    };

    const dishes = (): HTMLElement[] => [
        ...(row.current?.querySelectorAll<HTMLElement>('[aria-pressed]') ?? []),
    ];
    const makeWave = ({ clientX, pointerType }: PointerEvent): void => {
        if (pointerType !== MOUSE) {
            return;
        }
        for (const dish of dishes()) {
            const { left, width } = dish.getBoundingClientRect();
            const distance = Math.abs(left + width / 2 - clientX);
            const near = Math.max(0, 1 - distance / REACH);
            dish.style.setProperty('--near', String(near * near));
        }
    };
    const calmDown = (): void => {
        for (const dish of dishes()) {
            dish.style.removeProperty('--near');
        }
    };

    return (
        <div className="home-counter">
            <div
                aria-label={t('categories')}
                className="home-counter-row no-scrollbar noscript:hidden"
                onPointerLeave={calmDown}
                onPointerMove={makeWave}
                ref={row}
                role="group"
            >
                {groups.map(({ drawing, key, name }, order) => (
                    <Toggle
                        className="home-counter-dish"
                        data-drawing-area=""
                        key={key}
                        onClick={() => onChoose(key)}
                        onFocus={({ currentTarget }) => {
                            onNear();
                            if (currentTarget.matches(':focus-visible')) {
                                bringToMiddle(currentTarget);
                            }
                        }}
                        onPointerEnter={(event) => pointAt(event, key)}
                        pressed={key === chosen}
                        size="none"
                        variant="ghost"
                    >
                        <span
                            className="home-counter-drawing"
                            style={drawingRoom(drawing)}
                        >
                            {drawings[order]}
                        </span>
                        <span className="home-counter-name">{name}</span>
                    </Toggle>
                ))}
            </div>
            <nav
                aria-label={t('categories')}
                className="hidden noscript:contents"
            >
                <div className="home-counter-row no-scrollbar">
                    {groups.flatMap(({ address, drawing, key, name }, order) =>
                        address === null
                            ? []
                            : [
                                  <Link
                                      className="home-counter-dish"
                                      href={address}
                                      key={key}
                                      prefetch={false}
                                  >
                                      <span
                                          className="home-counter-drawing"
                                          style={drawingRoom(drawing)}
                                      >
                                          {drawings[order]}
                                      </span>
                                      <span className="home-counter-name">
                                          {name}
                                      </span>
                                  </Link>,
                              ],
                    )}
                </div>
            </nav>
        </div>
    );
}
