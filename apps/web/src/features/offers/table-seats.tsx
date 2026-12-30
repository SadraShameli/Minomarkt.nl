import type { ReactNode } from 'react';

import { EmptyPlate } from '~/components/drawings/empty-plate';
import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

import { TableTop } from './table-top';

const ROUND = 360;

export function TableSeats({
    chosen = null,
    className,
    seats,
}: {
    readonly chosen?: number | null;
    readonly className?: string;
    readonly seats: readonly ReactNode[];
}) {
    const step = ROUND / seats.length;

    return (
        <div className={cn('absolute inset-0', className)}>
            <TableTop className="absolute inset-0 size-full rotate-[calc(var(--turn)+90deg)]" />
            {seats.map((drawing, place) => {
                const style: MotionStyle = { '--seat': `${place * step}deg` };
                return (
                    <span
                        className="absolute inset-[33.5%] [transform:rotate(calc(var(--table-start)+var(--seat)+var(--turn)))_translateX(92.4%)_rotate(calc(-1*(var(--table-start)+var(--seat)+var(--turn))))]"
                        data-seat={place}
                        key={place}
                        style={style}
                    >
                        <span
                            className={cn(
                                'absolute inset-0 grid place-items-center transition-[scale] duration-700 ease-soft',
                                chosen !== null &&
                                    (chosen === place
                                        ? 'scale-105'
                                        : 'scale-82'),
                            )}
                        >
                            <span className="absolute inset-0 [&>svg]:size-full">
                                <EmptyPlate />
                            </span>
                            <span className="relative w-[70%]">{drawing}</span>
                        </span>
                    </span>
                );
            })}
        </div>
    );
}
