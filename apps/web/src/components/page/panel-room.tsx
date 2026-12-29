'use client';

import { type ComponentProps, useRef } from 'react';

import { useShownMark } from '~/components/frame/use-shown-mark';

export function PanelRoom(props: ComponentProps<'div'>) {
    const room = useRef<HTMLDivElement>(null);
    useShownMark(room, 'data-panels-shown');

    return (
        <div data-panels-shown="" data-slot="panels" {...props} ref={room} />
    );
}
