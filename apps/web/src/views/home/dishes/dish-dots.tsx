import { useTranslations } from 'next-intl';

import type { MotionStyle } from '~/components/motion/timing';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import type { HomeDish } from '~/views/home/dish-groups';

const DOT =
    'grid h-(--dot-height) place-items-center large-text:h-(--dot-height) phone-upright:w-(--dot-width) before:size-(--dot-size) before:rounded-pill before:bg-primary-400 before:transition-[background-color] hover:before:bg-primary-700 focus-visible:rounded-corner-10-12';

const MARK =
    "after:pointer-events-none after:absolute after:top-[calc((var(--dot-height)-var(--dot-mark))/2)] after:start-[calc(50%-var(--dot-size)/2)] after:h-(--dot-mark) after:w-(--dot-size) after:translate-y-[calc(var(--dot-place)*var(--dot-height))] after:rounded-pill after:bg-primary-950 after:content-[''] after:transition-[translate] after:duration-350 after:ease-soft phone-upright:after:start-[calc((var(--dot-width)-var(--dot-mark))/2)] phone-upright:after:top-[calc((var(--dot-height)-var(--dot-size))/2)] phone-upright:after:h-(--dot-size) phone-upright:after:w-(--dot-mark) phone-upright:after:translate-x-[calc(var(--dot-place)*var(--dot-width)*var(--forward))] phone-upright:after:translate-y-0";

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
                'relative grid w-touch content-start [--dot-size:8px] phone-upright:col-span-full phone-upright:row-start-2 phone-upright:w-max phone-upright:grid-flow-col phone-upright:self-end [@media(min-width:901px)_and_(min-height:501px)]:[--dot-size:10px]',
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
