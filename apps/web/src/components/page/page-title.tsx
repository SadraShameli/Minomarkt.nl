import { useRender } from '@base-ui/react/use-render';

import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

import {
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
    readonly title: string;
}

export function PageTitle({
    className,
    render,
    style,
    title,
    ...props
}: PageTitleProps) {
    const { endsWithAmount, isLong, longestWord } = measureTitle(title);
    const letters: MotionStyle = { '--longest-word': String(longestWord) };

    return useRender({
        defaultTagName: 'h1',
        props: {
            ...props,
            children: keepAmountTogether(wholeEmailWord(title)),
            className: cn(
                TITLE,
                isLong ? LONG : NORMAL,
                endsWithAmount && 'text-wrap',
                className,
            ),
            style: { ...letters, ...style },
        },
        render,
    });
}
