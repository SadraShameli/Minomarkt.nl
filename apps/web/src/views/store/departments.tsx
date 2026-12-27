'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type CSSProperties,
    type ReactNode,
    useId,
    useRef,
    useState,
} from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { unbroken } from '~/lib/unbroken';

export interface Department {
    readonly details: ReactNode;
    readonly id: string;
    readonly name: string;
    readonly picture: ReactNode;
}

interface ListStyle extends CSSProperties {
    readonly '--department-count': number;
}

const LIST =
    'mt-5 grid gap-3 [--department-gap:16px] desktop:@container desktop:mt-12 desktop:flex desktop:h-[clamp(380px,calc(100svh-353px),640px)] desktop:gap-(--department-gap) desktop:[--department-growth:2.3] low:mt-7 low:h-[clamp(360px,calc(100svh-320px),640px)] narrow:[--department-growth:1.7] noscript:[--department-growth:1]';

const ITEM =
    'group/department relative overflow-clip rounded-[28px] bg-primary-100 desktop:me-0 desktop:flex desktop:w-(--department-width) desktop:flex-none desktop:items-end desktop:rounded-[44px] desktop:bg-primary-700 desktop:p-3.5 desktop:[--department-extra:calc(var(--department-width)*(var(--department-growth)-1))] desktop:[--department-width:calc((100cqi-(var(--department-count)-1)*var(--department-gap))/(var(--department-count)-1+var(--department-growth)))] desktop:data-open:-me-(--department-extra) desktop:data-open:w-[calc(var(--department-width)+var(--department-extra))] desktop:[[data-open]~&]:translate-x-[calc(var(--department-extra)*var(--forward))] desktop:motion-safe:transition-[margin-inline-end,translate,width] desktop:motion-safe:duration-700 desktop:motion-safe:ease-soft';

const TOGGLE =
    'hidden bg-white desktop:absolute desktop:top-4.5 desktop:end-4.5 desktop:z-1 desktop:grid desktop:group-hover/department:bg-primary-200 desktop:group-data-open/department:hidden desktop:after:absolute desktop:after:-inset-[900px] focus-visible:shadow-[0_0_0_8px_var(--color-white)] noscript:hidden!';

const FOLD =
    'desktop:invisible desktop:grid desktop:grid-rows-[0fr] desktop:opacity-0 desktop:group-data-open/department:visible desktop:group-data-open/department:grid-rows-[1fr] desktop:group-data-open/department:opacity-100 desktop:motion-safe:transition-[grid-template-rows,opacity,visibility] desktop:motion-safe:duration-[600ms,300ms,600ms] desktop:motion-safe:ease-soft noscript:visible! noscript:grid-rows-[1fr]! noscript:opacity-100!';

export function Departments({
    departments,
}: {
    readonly departments: readonly Department[];
}) {
    const t = useTranslations('common.views');
    const [open, setOpen] = useState(0);
    const list = useRef<HTMLUListElement>(null);
    const id = useId();
    const style: ListStyle = { '--department-count': departments.length };

    const show = (place: number) => {
        setOpen(place);
        list.current?.children[place]
            ?.querySelector('h3')
            ?.focus({ preventScroll: true });
    };

    return (
        <ul className={LIST} ref={list} style={style}>
            {departments.map(
                ({ details, id: department, name, picture }, place) => {
                    const isOpen = place === open;
                    return (
                        <Enter
                            className={ITEM}
                            data-drawing-area=""
                            data-open={isOpen ? '' : undefined}
                            effect={EntranceEffect.Card}
                            key={department}
                            render={<li />}
                        >
                            {picture}
                            <Button
                                aria-controls={`${id}-${place}`}
                                aria-expanded={isOpen}
                                aria-label={t('moreAbout', { name })}
                                className={TOGGLE}
                                onClick={() => show(place)}
                                size="icon"
                                variant="outline"
                            >
                                <Plus />
                            </Button>
                            <Card
                                className="relative block rounded-none px-4.5 pt-4.5 pb-4 desktop:w-full desktop:max-w-[500px] desktop:data-[size=default]:rounded-[32px] desktop:data-[size=default]:px-5.5 desktop:data-[size=default]:py-6 narrow:data-[size=default]:px-4 narrow:data-[size=default]:py-4.5"
                                variant="tint"
                            >
                                <h3
                                    className="text-23-26 leading-none font-extrabold tracking-[-0.02em] text-balance focus-visible:rounded-sm narrow:text-[20px]"
                                    tabIndex={-1}
                                >
                                    {unbroken(name)}
                                </h3>
                                <CardContent
                                    className={FOLD}
                                    id={`${id}-${place}`}
                                >
                                    <div className="-mx-1.5 -mb-1.5 overflow-hidden px-1.5 pb-1.5">
                                        {details}
                                    </div>
                                </CardContent>
                            </Card>
                        </Enter>
                    );
                },
            )}
        </ul>
    );
}
