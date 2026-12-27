'use client';

import type { ReactNode } from 'react';

import { askedValue, useList } from '~/components/page/list';
import { BagDishes, type BagPlace } from '~/features/menu/bag-dishes';

import type { PackageChoice } from './packages-selection';

interface PackagesBagProps {
    readonly active: string;
    readonly choices: readonly Pick<PackageChoice, 'packed' | 'value'>[];
    readonly parameter: string;
    readonly pictures: Readonly<Record<string, ReactNode>>;
}

const PLACES: readonly BagPlace[] = [
    {
        className: 'top-[11.7%] start-[33%] w-[34%] [&_svg]:-rotate-6',
        sunkX: '0%',
        sunkY: '158%',
    },
    {
        className: 'top-[25.2%] start-[11.9%] w-[34%] [&_svg]:-rotate-16',
        sunkX: '62%',
        sunkY: '112%',
    },
    {
        className: 'top-[23.4%] start-[54.8%] w-[34%] [&_svg]:rotate-14',
        sunkX: '-64%',
        sunkY: '118%',
    },
    {
        className: 'top-[36.9%] start-[24.2%] w-[34%] [&_svg]:rotate-7',
        sunkX: '26%',
        sunkY: '72%',
    },
    {
        className: 'top-[38.1%] start-[43.9%] w-[34%] [&_svg]:-rotate-8',
        sunkX: '-32%',
        sunkY: '68%',
    },
];

export function PackagesBag({
    active,
    choices,
    parameter,
    pictures,
}: PackagesBagProps) {
    const { asked } = useList();
    const chosen = askedValue(asked, parameter) ?? active;
    const shown = choices.find(({ value }) => value === chosen) ?? choices[0];

    return (
        <div
            aria-hidden
            className="absolute -bottom-3 left-1/2 aspect-310/360 h-[290px] -translate-x-1/2 desktop:bottom-0 desktop:h-[330px] xl:-end-[26px] xl:start-auto xl:h-[min(400px,28vw)] xl:translate-x-0"
        >
            <BagDishes
                dishClassName="duration-900 ease-soft"
                dishes={(shown?.packed ?? []).map((name) => ({
                    name,
                    picture: pictures[name],
                }))}
                places={PLACES}
            />
        </div>
    );
}
