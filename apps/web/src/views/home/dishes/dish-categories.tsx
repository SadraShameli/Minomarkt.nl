import { useTranslations } from 'next-intl';
import { type MouseEvent, useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { Toggle } from '~/components/ui/toggle';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';
import type { DishGroup } from '~/views/home/dish-groups';

export interface CategoryChoice {
    readonly direction: number;
    readonly isRow: boolean;
    readonly key: string;
}

const MOST_AT_FULL_HEIGHT = 10;

const PLACE =
    'no-scrollbar absolute inset-x-0 top-[calc(var(--categories-top)-2px)] z-3 flex gap-0.5 overflow-x-auto px-(--edge) py-1.5 [@media(min-width:901px)_and_(min-height:501px)]:top-(--middle) [@media(min-width:901px)_and_(min-height:501px)]:end-auto [@media(min-width:901px)_and_(min-height:501px)]:start-gutter [@media(min-width:901px)_and_(min-height:501px)]:grid [@media(min-width:901px)_and_(min-height:501px)]:-translate-y-1/2 [@media(min-width:901px)_and_(min-height:501px)]:overflow-visible [@media(min-width:901px)_and_(min-height:501px)]:p-0';

const PILL =
    'flex h-(--category-height) flex-none items-center justify-start rounded-pill px-(--category-inset) text-start text-[length:var(--category-letters)] font-bold whitespace-nowrap transition-colors hover:bg-primary-300';

function middleOf(row: HTMLElement, button: HTMLElement): number {
    return button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
}

export function DishCategories({
    chosen,
    groups,
    onChoose,
    onPrepare,
}: {
    readonly chosen: string;
    readonly groups: readonly DishGroup[];
    readonly onChoose: (choice: CategoryChoice) => void;
    readonly onPrepare: (key: string) => void;
}) {
    const t = useTranslations('common.views');
    const row = useRef<HTMLDivElement>(null);
    const count: MotionStyle = { '--category-count': String(groups.length) };

    const bringToMiddle = (button: HTMLButtonElement): void => {
        row.current?.scrollTo({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
            left: middleOf(row.current, button),
        });
    };

    const press = (
        { currentTarget: button }: MouseEvent<HTMLButtonElement>,
        key: string,
    ) => {
        const previous = row.current?.querySelector<HTMLElement>(
            '[aria-pressed="true"]',
        );
        const placeOf = (wanted: string) =>
            groups.findIndex((group) => group.key === wanted);
        onChoose({
            direction: Math.sign(placeOf(key) - placeOf(chosen)),
            isRow: previous?.offsetTop === button.offsetTop,
            key,
        });
        bringToMiddle(button);
    };

    return (
        <>
            <div
                aria-label={t('categories')}
                className={cn(PLACE, 'noscript:hidden')}
                data-dish-categories=""
                data-many-categories={
                    groups.length > MOST_AT_FULL_HEIGHT ? '' : undefined
                }
                ref={row}
                role="group"
                style={count}
            >
                {groups.map(({ key, name }) => (
                    <Toggle
                        className={cn(PILL, 'large-text:h-(--category-height)')}
                        key={key}
                        onClick={(event) => press(event, key)}
                        onFocus={({ currentTarget }) => {
                            if (currentTarget.matches(':focus-visible')) {
                                bringToMiddle(currentTarget);
                            }
                        }}
                        onPointerEnter={() => onPrepare(key)}
                        pressed={key === chosen}
                        size="none"
                        variant="ghost"
                    >
                        {name}
                    </Toggle>
                ))}
            </div>
            <nav
                aria-label={t('categories')}
                className="hidden noscript:contents"
            >
                <div className={PLACE} style={count}>
                    {groups.flatMap(({ address, key, name }) =>
                        address === null
                            ? []
                            : [
                                  <Link
                                      className={PILL}
                                      href={address}
                                      key={key}
                                      prefetch={false}
                                  >
                                      {name}
                                  </Link>,
                              ],
                    )}
                </div>
            </nav>
        </>
    );
}
