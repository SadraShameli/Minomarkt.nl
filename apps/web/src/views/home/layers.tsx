import type { ComponentProps } from 'react';

import { cn } from '~/lib/utils';

const LAYER = [
    'relative nth-2:z-6 nth-3:z-5 nth-4:z-4 nth-5:z-3 nth-6:z-2',
    'motion-reduce:nth-[n+4]:-mt-(--layer-round) motion-reduce:nth-3:-mt-[calc(var(--layer-round)+var(--layer-peek)+100lvh-100svh)]',
    'motion-safe:nth-[n+3]:-mt-(--layer-height) motion-safe:nth-[n+3]:after:block motion-safe:nth-[n+3]:after:h-[calc(var(--layer-height)*(1+var(--layer-pause)))]',
].join(' ');

const PANEL =
    'relative min-h-(--layer-height) px-gutter pt-below-91-104 pb-(--panel-end) desktop:pt-[max(132px,8vw)] desktop:pb-[152px] motion-reduce:rounded-b-(--layer-round) motion-safe:sticky motion-safe:top-0 motion-safe:[clip-path:inset(0_0_var(--layer-cut,0px)_round_0_0_var(--layer-corner,0px)_var(--layer-corner,0px))]';

export const FIRST_PANEL = `${PANEL} [--layer-corner:var(--layer-round)] [--layer-cut:calc(var(--layer-peek)+100lvh-100dvh)] motion-reduce:[clip-path:inset(0_0_var(--layer-cut)_round_0_0_var(--layer-corner)_var(--layer-corner))]`;

export const PANEL_MARK = { 'data-layer-panel': '' } as const;

export function LayerPlace(props: ComponentProps<'div'>) {
    return <div className={LAYER} data-layer="" {...props} />;
}

export function Layer({
    anchor,
    className,
    ...props
}: ComponentProps<'section'> & { readonly anchor?: string }) {
    return (
        <LayerPlace>
            {anchor && (
                <span
                    className="absolute top-0 scroll-mt-0 motion-safe:top-(--layer-height)"
                    id={anchor}
                />
            )}
            <section
                className={cn(PANEL, className)}
                {...PANEL_MARK}
                {...props}
            />
        </LayerPlace>
    );
}
