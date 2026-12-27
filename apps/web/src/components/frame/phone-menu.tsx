'use client';

import { useTranslations } from 'next-intl';
import { useDeferredValue, useId, useRef } from 'react';

import { showMissingPart } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { onDemand, useLatePart } from '~/lib/on-demand';
import { useMatches } from '~/lib/use-mobile';
import { cn } from '~/lib/utils';

import type { PhoneMenuWindowProps } from './phone-menu-window';

const NARROW = '(width < 1081px)';
const FOCUS_GUARD = '[data-base-ui-focus-guard]';

const menuWindow = onDemand(() => import('./phone-menu-window'));

interface PhoneMenuProps extends Pick<
    PhoneMenuWindowProps,
    'account' | 'contactUrl' | 'isOpen' | 'items'
> {
    readonly onOpenChange: (isOpen: boolean) => void;
}

export function PhoneMenu({ isOpen, onOpenChange, ...menu }: PhoneMenuProps) {
    const t = useTranslations('frame');
    const id = useId();
    const button = useRef<HTMLButtonElement>(null);
    const isNarrow = useMatches(NARROW);
    const close = () => onOpenChange(false);
    useLatePart(menuWindow, isNarrow);
    const loaded = useLatePart(menuWindow, isOpen, () => {
        close();
        showMissingPart();
    });
    const isReady = useDeferredValue(loaded !== null, false);

    function isInMenu(place: Element): boolean {
        return (
            place.matches(FOCUS_GUARD) ||
            document.querySelector(`#${id}`)?.contains(place) === true
        );
    }

    return (
        <>
            <Button
                aria-controls={isOpen && loaded ? id : undefined}
                aria-expanded={isOpen}
                aria-haspopup="dialog"
                className="ms-[clamp(4px,calc(20vw-49px),11px)] text-16-17 max-[349px]:px-[13px] desktop:ms-3.5 desktop:px-6 desktop:text-[19px] navigation:hidden noscript:hidden large-text:ms-0 large-text:px-1.5 large-text:text-[15px]"
                onBlur={({ relatedTarget }) => {
                    if (isOpen && relatedTarget && !isInMenu(relatedTarget)) {
                        close();
                    }
                }}
                onClick={({ currentTarget }) => {
                    currentTarget.focus({ preventScroll: true });
                    onOpenChange(!isOpen);
                }}
                ref={button}
                size="nav"
                variant="dark"
            >
                <span className="grid justify-items-center *:[grid-area:1/1]">
                    <span className={cn(isOpen && 'invisible')}>
                        {t('menu')}
                    </span>
                    <span className={cn(!isOpen && 'invisible')}>
                        {t('close')}
                    </span>
                </span>
            </Button>
            {loaded && (
                <loaded.PhoneMenuWindow
                    {...menu}
                    id={id}
                    isOpen={isOpen && isReady}
                    onClose={close}
                    opener={button}
                />
            )}
        </>
    );
}
