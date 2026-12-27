import * as z from 'zod';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { actionOf } from './actions';
import { LinkValue, PhotoValue, TextValue, Words } from './block-values';
import { SiteText } from './site-text';

export const PartValues = z.array(
    z.object({
        button: LinkValue,
        drawing: z.enum(DrawingName).nullable(),
        id: z.string(),
        photo: PhotoValue,
        text: TextValue,
        title: Words,
    }),
);

export type DrawnPart = z.output<typeof PartValues>[number];

interface ListLook {
    readonly drawing: string;
    readonly item: string;
    readonly itemWithLink?: string;
    readonly link: string;
    readonly text: string;
    readonly textAboveLink?: string;
    readonly title: string;
}

const NARROW: ListLook = {
    drawing: 'desktop:[grid-area:1/1/4/2] desktop:h-20',
    item: 'desktop:grid-cols-[96px_minmax(0,1fr)] desktop:items-start desktop:gap-x-7 desktop:gap-y-1.5',
    link: 'desktop:col-start-2',
    text: 'desktop:col-start-2',
    title: 'desktop:col-start-2 desktop:text-[28px]',
};

const WIDE: ListLook = {
    drawing:
        'desktop:[grid-area:1/1] desktop:h-[104px] narrow:row-[1/3] narrow:h-20',
    item: 'desktop:grid-cols-[132px_minmax(0,1.1fr)_minmax(0,1fr)] desktop:gap-x-9 desktop:gap-y-0 narrow:grid-cols-[96px_minmax(0,1fr)_minmax(0,1fr)] narrow:gap-x-6 narrow:gap-y-1',
    itemWithLink:
        'desktop:grid-cols-[132px_minmax(0,1.1fr)_minmax(0,1fr)_190px]',
    link: 'desktop:col-start-4 desktop:justify-self-end narrow:[grid-area:2/3] narrow:justify-self-start',
    text: 'desktop:col-start-3 narrow:row-[1/3]',
    textAboveLink: 'narrow:row-[1/2]',
    title: 'desktop:col-start-2 desktop:text-[clamp(32px,3.4vw,48px)] narrow:row-[1/3]',
};

export function DrawingList({
    isNarrow = false,
    parts,
}: {
    readonly isNarrow?: boolean;
    readonly parts: readonly DrawnPart[];
}) {
    const look = isNarrow ? NARROW : WIDE;

    return (
        <ul className="desktop:border-t-2 desktop:border-primary-200">
            {parts.map(({ button, drawing, id, text, title }) => {
                const link = actionOf(button);
                return (
                    <Enter
                        className={cn(
                            'grid grid-cols-[minmax(0,1fr)_72px] items-center gap-x-3.5 gap-y-1.5 border-b-2 border-primary-200 pt-4 pb-3 max-desktop:last:border-0 max-desktop:last:pb-0 desktop:py-7',
                            look.item,
                            link && look.itemWithLink,
                        )}
                        data-drawing-area=""
                        effect={EntranceEffect.Row}
                        key={id}
                        render={<li />}
                    >
                        {drawing && (
                            <div
                                className={cn(
                                    'h-[68px] justify-self-center [grid-area:1/2/3/3]',
                                    look.drawing,
                                )}
                                data-drawing=""
                            >
                                <NamedDrawing
                                    className="h-full [&_svg]:h-full [&_svg]:w-auto [&_svg]:max-w-size-114-132 max-desktop:[&_svg]:max-w-[72px] narrow:[&_svg]:max-w-[96px]"
                                    name={drawing}
                                />
                            </div>
                        )}
                        <h3
                            className={cn(
                                'col-start-1 text-[24px] leading-none font-extrabold tracking-[-0.02em]',
                                look.title,
                            )}
                        >
                            {unbroken(title)}
                        </h3>
                        <div
                            className={cn(
                                'col-start-1',
                                look.text,
                                link && look.textAboveLink,
                            )}
                        >
                            <SiteText className="typeset-answer" text={text} />
                        </div>
                        {link && (
                            <ArrowLink
                                className={cn(
                                    'col-start-1 justify-self-start',
                                    look.link,
                                )}
                                link={link}
                            />
                        )}
                    </Enter>
                );
            })}
        </ul>
    );
}
