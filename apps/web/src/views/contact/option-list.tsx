import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { linkTarget } from '~/components/page/arrow-link';
import { PlainLink } from '~/components/page/plain-link';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { ContactOption } from './contact-options';

const LIST = [
    'mt-4 grid gap-2 [--drawing-size:44px]',
    'min-[560px]:max-desktop:grid-cols-2 min-[560px]:max-desktop:gap-[9px]',
    'desktop:col-span-full desktop:mt-[calc(var(--drawing-size)*0.4+56px)] desktop:auto-cols-[minmax(0,1fr)] desktop:grid-flow-col desktop:gap-4 desktop:[--drawing-size:128px]',
    'short:mt-[11px] short:grid-cols-2 short:gap-1.5 short:[--drawing-size:26px] short:max-[359px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] short:max-[349px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] short:max-[349px]:[--drawing-size:var(--spacing-size-22-24)] smallest:[--drawing-size:var(--spacing-size-22-24)]',
    'low:mt-[calc(var(--drawing-size)*0.4+36px)] low:[--drawing-size:clamp(84px,16svh,104px)] lowest:mt-[calc(var(--drawing-size)*0.4+2px)] lowest:[--drawing-size:52px]',
    'narrow:gap-3 narrow:[@media(min-height:801px)]:[--drawing-size:96px]',
    'tablet:portrait:grid-flow-row tablet:portrait:grid-cols-2 tablet:portrait:gap-y-[calc(var(--drawing-size)*0.4+12px)]',
    'large-text:grid-cols-1',
].join(' ');

const LINK = [
    'grid h-full min-h-size-62-72 grid-cols-[var(--spacing-size-50-58)_minmax(0,1fr)] content-center gap-x-3.5 gap-y-px rounded-[21px] bg-white px-4 py-3 text-[16px] transition-[background-color] hover:bg-primary-100 focus-visible:rounded-[21px]',
    'min-[560px]:max-desktop:grid-cols-[44px_minmax(0,1fr)] min-[560px]:max-desktop:gap-x-[9px] min-[560px]:max-desktop:px-[11px]',
    'max-[349px]:px-[7px]',
    'desktop:flex desktop:flex-col desktop:gap-0 desktop:rounded-[36px] desktop:px-7 desktop:pt-0 desktop:pb-7 desktop:text-[18px] desktop:focus-visible:rounded-[36px]',
    'short:min-h-13 short:grid-cols-[28px_minmax(0,1fr)] short:gap-x-2 short:rounded-[16px] short:px-[9px] short:py-2.5 short:max-[349px]:grid-cols-[var(--spacing-size-22-24)_minmax(0,1fr)] short:max-[349px]:gap-x-1.5 smallest:grid-cols-[var(--spacing-size-22-24)_minmax(0,1fr)] smallest:gap-x-1.5 smallest:px-2.5',
    'lowest:pb-3 narrow:rounded-[28px] narrow:px-4.5 narrow:[@media(min-height:701px)]:pb-5 narrow:text-[16px] tablet:landscape:px-3 tablet:landscape:text-[14px]',
].join(' ');

const FIRST =
    'bg-primary-950 text-white hover:bg-primary-900 focus-on-dark focus-visible:-outline-offset-6';

const DRAWING =
    'row-span-2 h-(--drawing-size) place-self-center short:row-span-1 desktop:-mt-[calc(var(--drawing-size)*0.4)] desktop:mb-5 desktop:self-start lowest:mb-2 [&_svg]:block [&_svg]:h-full [&_svg]:w-auto max-desktop:[&_svg]:drop-shadow-none';

const TITLE =
    'self-end text-[20px] leading-none font-extrabold tracking-[-0.02em] short:self-center short:text-[17px] short:max-[349px]:text-[15px] desktop:self-start desktop:text-[34px] narrow:text-[26px]';

const TEXT =
    'wrap-anywhere max-[349px]:col-span-full max-[349px]:text-[clamp(14px,3.8vw,15px)] max-[349px]:tracking-[-0.03em] short:col-span-full short:text-[clamp(14px,3.8vw,15px)] short:leading-[1.25] short:tracking-[-0.02em] desktop:mt-2 lowest:mt-[3px]';

export function OptionList({
    beats,
    options,
}: {
    readonly beats: readonly number[];
    readonly options: readonly ContactOption[];
}) {
    return (
        <ul className={LIST}>
            {options.map(
                ({ address, drawing, opensNewTab, text, title }, place) => (
                    <Enter
                        beat={beats[place]}
                        data-drawing-area=""
                        effect={EntranceEffect.Card}
                        key={address}
                        render={<li />}
                    >
                        <PlainLink
                            className={cn(LINK, place === 0 && FIRST)}
                            {...linkTarget({
                                opensNewTab,
                                title,
                                url: address,
                            })}
                        >
                            <NamedDrawing className={DRAWING} name={drawing} />
                            <span className={TITLE}>{unbroken(title)}</span>
                            <span className={TEXT}>
                                <span className="link-line">
                                    {unbroken(text)}
                                </span>
                            </span>
                        </PlainLink>
                    </Enter>
                ),
            )}
        </ul>
    );
}
