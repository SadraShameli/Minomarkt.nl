'use client';

import { type ReactNode, useRef } from 'react';

import { FooterEdge } from '~/components/frame/footer-edge';
import { cn } from '~/lib/utils';

import { LayerWatch } from './layer-reveal';
import { useLayers } from './use-layers';

const SIZES =
    '[--layer-height:100lvh] [--layer-pause:0.4] [--layer-peek:20px] [--layer-round:28px] [--panel-end:calc(var(--layer-peek)+37px)] desktop:[--layer-pause:0.35] desktop:[--layer-peek:30px] desktop:[--layer-round:44px]';

export function LayerStack({ children }: { readonly children: ReactNode }) {
    const root = useRef<HTMLDivElement>(null);
    const backdrop = useRef<HTMLDivElement>(null);
    const { footerTop, heldHeight, watch } = useLayers(root, backdrop);

    return (
        <LayerWatch value={watch}>
            <div
                className={cn(
                    'text-primary-950 [overflow-anchor:none]',
                    SIZES,
                )}
                data-layers=""
                ref={root}
            >
                <div
                    aria-hidden
                    className="fixed inset-x-0 top-0 z-0 hidden h-lvh bg-primary-950 motion-safe:block print:hidden"
                    ref={backdrop}
                />
                {children}
            </div>
            <FooterEdge footerTop={footerTop} heldHeight={heldHeight} />
        </LayerWatch>
    );
}
