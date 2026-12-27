import { useTranslations } from 'next-intl';

import type { MotionStyle } from '~/components/motion/timing';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import type { HomeDish } from '~/views/home/dish-groups';

const DOT =
    'grid h-(--dot-height) place-items-center large-text:h-(--dot-height) before:size-(--dot-size) before:rounded-pill before:bg-primary-400 before:transition-[background-color] hover:before:bg-primary-700 focus-visible:rounded-corner-10-12';

const MARK =
    "after:pointer-events-none after:absolute after:top-[calc((var(--dot-height)-var(--dot-mark))/2)] after:start-[calc(50%-var(--dot-size)/2)] after:h-(--dot-mark) after:w-(--dot-size) after:translate-y-[calc(var(--dot-place)*var(--dot-height))] after:rounded-pill after:bg-primary-950 after:content-[''] motion-safe:after:transition-[translate] motion-safe:after:duration-350 motion-safe:after:ease-soft";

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
                'relative grid w-touch content-start [--dot-size:8px] [@media(min-width:901px)_and_(min-height:501px)]:[--dot-size:10px]',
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
