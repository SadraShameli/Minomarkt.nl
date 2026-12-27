'use client';

import { Direction, directionOf } from '@minomarkt/shared/values/locale';
import {
    CheckIcon,
    ExclamationMarkIcon,
    type LucideIcon,
    XIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type * as React from 'react';
import { Toaster as Sonner } from 'sonner';

import { BareInfo } from '~/components/icons';
import { buttonVariants } from '~/components/ui/button';
import { cn } from '~/lib/utils';

const PLACE = {
    bottom: 'var(--messages-floor)',
    left: 'var(--messages-side)',
    right: 'var(--messages-side)',
} as const;

const toastStyle = { '--width': '25rem' } satisfies Record<string, string>;

const toastActionStyle =
    'col-start-2 row-start-2 -mt-1 -mb-space-9-10 gap-space-8-9 justify-self-start text-[15px] whitespace-nowrap text-primary-200 group-data-[type=error]/toast:text-primary-950 desktop:text-[17px] large-text:mb-0 large-text:whitespace-normal';

function ToastMark({ icon: Icon }: { readonly icon: LucideIcon }) {
    return (
        <span className="grid size-10 place-items-center rounded-pill bg-primary-700 text-white [&>svg]:size-size-20-22 [&>svg]:[stroke-width:2.8]">
            <Icon />
        </span>
    );
}

function Toaster({ style, ...props }: React.ComponentProps<typeof Sonner>) {
    const t = useTranslations('common');
    const frame = useTranslations('frame');
    const isRightToLeft = directionOf(useLocale()) === Direction.RightToLeft;

    return (
        <Sonner
            className="[--messages-floor:var(--spacing-above-bar)] [--messages-side:16px] desktop:[--messages-side:24px] min-[1001px]:in-[body:has([data-no-order-bar])]:[--messages-floor:24px] min-[1001px]:in-[body:has([data-messages-beside])]:[--messages-side:calc(var(--spacing-gutter)+440px+24px)] 2xl:[--messages-floor:24px] print:hidden"
            closeButton
            customAriaLabel={t('messages')}
            icons={{
                close: <XIcon />,
                error: <ToastMark icon={ExclamationMarkIcon} />,
                info: <ToastMark icon={BareInfo} />,
                success: <ToastMark icon={CheckIcon} />,
            }}
            mobileOffset={PLACE}
            offset={PLACE}
            position={isRightToLeft ? 'bottom-left' : 'bottom-right'}
            style={{ ...toastStyle, ...style }}
            swipeDirections={['left', 'right']}
            toastOptions={{
                classNames: {
                    actionButton: cn(
                        buttonVariants({ size: 'link', variant: 'link' }),
                        toastActionStyle,
                    ),
                    closeButton: cn(
                        buttonVariants({ size: 'icon-xs', variant: 'ghost' }),
                        'col-start-3 row-span-2 row-start-1 hover:bg-primary-800 group-data-[type=error]/toast:hover:bg-primary-100 focus-visible:-outline-offset-3 [&_svg]:size-size-18-20! [&_svg]:[stroke-width:2.8]',
                    ),
                    content: 'col-start-2 row-start-1',
                    icon: 'col-start-1 row-span-2 row-start-1',
                    title: 'grid gap-2',
                    toast: 'group/toast grid min-h-size-66-76 w-(--width) grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[1fr_auto] items-center gap-x-[9px] rounded-corner-24-28 bg-primary-950 py-space-11-12 pe-2 ps-[11px] font-sans text-16-18 leading-[1.25] font-bold text-white shadow-card-pile inset-ring-2 inset-ring-primary-800 select-none focus-on-dark focus-visible:outline-3! focus-visible:outline-offset-3! focus-visible:outline-primary-700! data-[expanded=false]:data-[front=false]:*:invisible data-[expanded=false]:data-[front=false]:*:opacity-0 data-[type=error]:bg-white data-[type=error]:text-primary-950 data-[type=error]:inset-ring-3 data-[type=error]:inset-ring-primary-700 data-[type=error]:[--focus-ring:var(--color-primary-700)] desktop:gap-x-space-12-14 desktop:ps-space-12-14',
                },
                closeButtonAriaLabel: frame('close'),
                unstyled: true,
            }}
            visibleToasts={4}
            {...props}
        />
    );
}

export { Toaster, toastActionStyle };
