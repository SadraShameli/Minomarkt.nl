import * as z from 'zod';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { ContentBlock } from '~/server/content-view';
import { actionOf } from '~/views/parts/actions';
import { Words } from '~/views/parts/block-values';
import { PartValues } from '~/views/parts/drawing-list';
import { PanelTitle } from '~/views/parts/panel-title';
import { SiteText } from '~/views/parts/site-text';

const Values = z.object({ parts: PartValues, title: Words });

const LIST =
    'mt-5 grid grid-cols-[minmax(0,1fr)] gap-[9px] desktop:mt-space-26-32 desktop:gap-space-14-16 navigation:mt-space-69-84 navigation:grid-cols-3 navigation:gap-space-16-20';

const ITEM =
    'grid grid-cols-[minmax(0,1fr)_72px] items-start gap-x-space-11-12 rounded-[24px] bg-primary-100 pt-4 pe-3.5 pb-[9px] ps-[18px] desktop:grid-cols-[minmax(0,1fr)_var(--spacing-size-120-140)] desktop:rounded-corner-28-32 desktop:px-space-23-28 desktop:py-space-18-22 navigation:flex navigation:flex-col navigation:gap-0 navigation:pt-0 navigation:pb-space-16-20';

const DRAWING =
    'col-start-2 row-[1/4] h-19 self-center justify-self-center desktop:h-size-114-132 navigation:mt-[calc(-1*var(--spacing-space-38-46))] navigation:mb-space-12-14 navigation:self-start [&_svg]:h-full [&_svg]:w-auto [&_svg]:max-w-full';

export function MenuFacts({
    block,
    id,
    tone,
}: {
    readonly block: ContentBlock;
    readonly id: string | undefined;
    readonly tone?: PanelTone;
}) {
    const { parts, title } = Values.parse(block);

    return (
        parts.length > 0 && (
            <Panel id={id} tone={tone}>
                <PanelTitle>{title}</PanelTitle>
                <ul className={LIST}>
                    {parts.map(
                        ({ button, drawing, id: key, text, title: name }) => {
                            const link = actionOf(button);
                            return (
                                <Enter
                                    className={cn(
                                        ITEM,
                                        tone === PanelTone.Light && 'bg-white',
                                    )}
                                    data-drawing-area=""
                                    effect={EntranceEffect.Card}
                                    key={key}
                                    render={<li />}
                                >
                                    {drawing && (
                                        <div
                                            className={DRAWING}
                                            data-drawing=""
                                        >
                                            <NamedDrawing
                                                className="h-full"
                                                name={drawing}
                                            />
                                        </div>
                                    )}
                                    <h3 className="col-start-1 text-[23px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px]">
                                        {unbroken(name)}
                                    </h3>
                                    <div className="col-start-1 mt-1.5 mb-0.5 desktop:mt-space-9-10 desktop:mb-2 desktop:text-[20px] navigation:flex-1">
                                        <SiteText
                                            className="typeset-answer"
                                            text={text}
                                        />
                                    </div>
                                    {link && (
                                        <ArrowLink
                                            className="col-start-1 max-navigation:justify-self-start max-navigation:whitespace-nowrap large-text:col-span-full large-text:whitespace-normal"
                                            link={link}
                                        />
                                    )}
                                </Enter>
                            );
                        },
                    )}
                </ul>
            </Panel>
        )
    );
}
