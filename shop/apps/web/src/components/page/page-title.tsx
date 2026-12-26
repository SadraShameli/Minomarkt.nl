import { useRender } from '@base-ui/react/use-render';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter, type EnterProps } from '~/components/motion/enter';
import { SplitWords } from '~/components/motion/split-title';
import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

import {
    hasSoftHyphen,
    keepAmountTogether,
    measureTitle,
    wholeEmailWord,
} from './title-measure';

const TITLE =
    'fit-words font-extrabold tracking-[-0.03em] text-balance wrap-break-word [--fit-room:calc(100cqi_-_var(--title-inset,2*var(--spacing-gutter)))]';

const NORMAL =
    'leading-[0.88] [--fit-size:calc(min(11.8vw,clamp(46px,24.7px_+_4.95vw,96px))*var(--title-scale))] low:[--fit-size:min(clamp(46px,24.7px_+_4.95vw,96px),12svh)]';

const LONG =
    'leading-[0.95] [--fit-size:calc(min(10.26vw,clamp(40px,26.4px_+_3.17vw,72px))*var(--title-scale))] low:[--fit-size:min(clamp(40px,26.4px_+_3.17vw,72px),9svh)]';

export interface PageTitleProps extends Omit<
    useRender.ComponentProps<'h1'>,
    'children' | 'title'
> {
    readonly beat?: EnterProps['beat'];
    readonly children?: ReactNode;
    readonly effect?:
        | typeof EntranceEffect.Heading
        | typeof EntranceEffect.Title
        | null;
    readonly title: string;
}

export function PageTitle({
    beat,
    children,
    className,
    effect = EntranceEffect.Title,
    render = <h1 />,
    style,
    title,
    ...props
}: PageTitleProps) {
    const { endsWithAmount, isLong, longestWord } = measureTitle(title);
    const letters: MotionStyle = { '--longest-word': String(longestWord) };
    const text = keepAmountTogether(wholeEmailWord(title));
    const isSplit = effect !== null && !hasSoftHyphen(title);
    const shared = {
        ...props,
        children:
            children ?? (isSplit ? <SplitWords>{text}</SplitWords> : text),
        className: cn(
            TITLE,
            isLong ? LONG : NORMAL,
            endsWithAmount && 'text-wrap',
            className,
        ),
        style: { ...letters, ...style },
    };

    return effect === null ? (
        <StillTitle {...shared} render={render} />
    ) : (
        <Enter {...shared} beat={beat} effect={effect} render={render} />
    );
}

function StillTitle({ render, ...props }: useRender.ComponentProps<'h1'>) {
    return useRender({ defaultTagName: 'h1', props, render });
}
