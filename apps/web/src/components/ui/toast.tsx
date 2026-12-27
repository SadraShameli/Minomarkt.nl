'use client';

import { Toast as ToastPrimitive } from '@base-ui/react/toast';
import * as React from 'react';

import { Icon, IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

function ToastProvider(props: ToastPrimitive.Provider.Props) {
    return <ToastPrimitive.Provider {...props} />;
}

function ToastPortal(props: ToastPrimitive.Portal.Props) {
    return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />;
}

function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
    return (
        <ToastPrimitive.Viewport
            data-slot="toast-viewport"
            aria-label="Meldingen"
            className={cn(
                'pointer-events-none fixed top-auto right-4 bottom-(--messages-floor) left-auto z-50 m-0 block w-[min(25rem,100vw-32px)] scroll-pb-[calc(16px+env(safe-area-inset-bottom,0px))] overflow-visible border-0 bg-transparent p-0 text-primary-950 outline-none desktop:right-6 desktop:w-[min(25rem,100vw-48px)] desktop:scroll-pb-[calc(24px+env(safe-area-inset-bottom,0px))] print:hidden',
                className,
            )}
            {...props}
        />
    );
}

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
    return (
        <ToastPrimitive.Root
            data-slot="toast"
            className={cn(
                'group/toast pointer-events-auto absolute inset-x-0 bottom-0 z-[calc(10-var(--toast-index))] h-(--toast-frontmost-height,var(--toast-height)) origin-center touch-pan-y rounded-corner-24-28 bg-primary-950 text-white shadow-card-pile inset-ring-2 inset-ring-primary-800 select-none focus-on-dark data-[type=error]:bg-white data-[type=error]:text-primary-950 data-[type=error]:inset-ring-3 data-[type=error]:inset-ring-primary-700 data-[type=error]:[--focus-ring:var(--color-primary-700)]',
                'transform-[translate(calc(max(var(--stack-x,0px),var(--stack-side,-40px))+var(--toast-swipe-movement-x)),var(--stack-y,0px))_rotate(var(--stack-turn,0deg))] max-desktop:[--stack-side:-7px]',
                'motion-safe:transition-[transform,opacity,height] motion-safe:duration-500 motion-safe:ease-spring',
                'data-starting-style:transform-[translateY(14px)] data-starting-style:opacity-0',
                'data-ending-style:opacity-0 data-ending-style:duration-250 data-ending-style:ease-in-out data-ending-style:not-data-swipe-direction:transform-[translateY(6px)]',
                'data-ending-style:data-[swipe-direction=left]:transform-[translate(calc(var(--toast-swipe-movement-x)-60%),var(--stack-y,0px))] data-ending-style:data-[swipe-direction=right]:transform-[translate(calc(var(--toast-swipe-movement-x)+60%),var(--stack-y,0px))]',
                'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-primary-600 after:opacity-(--stack-tint,0) after:inset-ring-2 after:inset-ring-primary-400 data-[type=error]:after:bg-primary-400 motion-safe:after:transition-opacity',
                className,
            )}
            {...props}
        />
    );
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
    return (
        <ToastPrimitive.Content
            data-slot="toast-content"
            className={cn(
                'flex min-h-size-66-76 items-center gap-[9px] py-space-11-12 pr-2 pl-[11px] text-16-18 leading-[1.25] font-bold motion-safe:transition-opacity desktop:gap-space-12-14 desktop:pl-space-12-14',
                className,
            )}
            {...props}
        />
    );
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
    return (
        <ToastPrimitive.Title
            data-slot="toast-title"
            render={<div />}
            className={cn('grid gap-2 wrap-anywhere', className)}
            {...props}
        />
    );
}

function ToastMark({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="toast-mark"
            className={cn(
                'grid size-10 shrink-0 place-items-center rounded-pill bg-primary-700 text-white [&>svg]:size-size-20-22 [&>svg]:[stroke-width:2.8]',
                className,
            )}
            {...props}
        />
    );
}

const toastActionLook =
    '-mt-1 -mb-space-9-10 gap-space-8-9 text-[15px] whitespace-nowrap text-primary-200 group-data-[type=error]/toast:text-primary-950 desktop:text-[17px] large-text:mb-0 large-text:whitespace-normal';

function ToastAction({
    className,
    ...props
}: React.ComponentProps<typeof Button>) {
    return (
        <Button
            data-slot="toast-action"
            variant="link"
            size="link"
            className={cn(toastActionLook, className)}
            {...props}
        />
    );
}

function ToastClose({ className, ...props }: ToastPrimitive.Close.Props) {
    return (
        <ToastPrimitive.Close
            data-slot="toast-close"
            aria-label="Sluiten"
            render={<Button variant="ghost" size="icon-xs" />}
            className={cn(
                'hover:bg-primary-800 group-data-[type=error]/toast:hover:bg-primary-100 focus-visible:-outline-offset-3 [&_svg]:size-size-18-20! [&_svg]:[stroke-width:2.8]',
                className,
            )}
            {...props}
        >
            <Icon name={IconName.Close} />
        </ToastPrimitive.Close>
    );
}

const createToastManager = ToastPrimitive.createToastManager;
const useToastManager = ToastPrimitive.useToastManager;

export {
    createToastManager,
    Toast,
    ToastAction,
    ToastClose,
    ToastContent,
    ToastMark,
    ToastPortal,
    ToastProvider,
    ToastTitle,
    ToastViewport,
    toastActionLook,
    useToastManager,
};
