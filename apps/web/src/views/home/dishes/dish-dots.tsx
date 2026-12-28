import { useTranslations } from 'next-intl';

import type { MotionStyle } from '~/components/motion/timing';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import type { HomeDish } from '~/views/home/dish-groups';

const DOT =
    'grid h-(--dot-height) w-(--dot-width) place-items-center large-text:h-(--dot-height) before:size-(--dot-size) before:rounded-pill before:bg-primary-400 before:transition-[background-color] hover:before:bg-primary-700 focus-visible:rounded-corner-10-12';

const MARK =
    "after:pointer-events-none after:absolute after:start-[calc((var(--dot-width)-var(--dot-mark))/2)] after:top-[calc((var(--dot-height)-var(--dot-size))/2)] after:h-(--dot-size) after:w-(--dot-mark) after:translate-x-[calc(var(--dot-place)*var(--dot-width)*var(--forward))] after:rounded-pill after:bg-primary-950 after:content-[''] after:transition-[translate] after:duration-350 after:ease-soft";

export function DishDots({
    chosen,
    dishes,
    onChoose,
    onPrepare,
}: {
    readonly chosen: number;
    readonly dishes: readonly HomeDish[];
    readonly onChoose: (place: number) => void;
    readonly onPrepare: (place: number) => void;
}) {
    const t = useTranslations('common.views');
    const place: MotionStyle = { '--dot-place': String(chosen) };

    return (
        <div
            aria-label={t('dishes')}
            className={cn(
                'relative col-span-full row-start-2 grid w-max grid-flow-col self-end [--dot-size:8px]',
                MARK,
            )}
            role="group"
            style={place}
        >
            {dishes.map(({ id, name }, dot) => (
                <Button
                    aria-current={dot === chosen}
                    aria-label={name}
                    className={DOT}
                    key={id}
                    onClick={() => onChoose(dot)}
                    onPointerEnter={() => onPrepare(dot)}
                    size="none"
                    variant="plain"
                />
            ))}
        </div>
    );
}
