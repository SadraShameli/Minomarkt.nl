import { type RefObject, useLayoutEffect, useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';

export const SlideState = {
    Active: 'active',
    Hidden: 'hidden',
    Leaving: 'leaving',
} as const;

export type SlideState = (typeof SlideState)[keyof typeof SlideState];

const PHOTO_PART = '[data-dish-photo]';

const WORDS_PART = '[data-dish-words]';
const EASE = 'cubic-bezier(0.3, 0, 0.3, 1)';
const REST = '0px 0px';
const PHOTO = { duration: 400, easing: EASE } as const;
const WORDS_IN = {
    delay: 120,
    duration: 280,
    easing: EASE,
    fill: 'backwards',
} as const;
const WORDS_OUT = { duration: 160, easing: EASE } as const;
const RETURN = { duration: 250, easing: EASE } as const;

function stop(element: Element | null | undefined): void {
    for (const animation of element?.getAnimations() ?? []) {
        animation.cancel();
    }
}

function opacityOf(element: Element, before: SlideState): string {
    const usual = before === SlideState.Active ? '1' : '0';
    return element.getAnimations().length > 0
        ? getComputedStyle(element).opacity
        : usual;
}

function fadeLate(image: HTMLImageElement | null): void {
    if (image && !image.complete) {
        image.addEventListener(
            'load',
            () => image.animate([{ opacity: 0 }, { opacity: 1 }], PHOTO),
            { once: true },
        );
    }
}

export function holdPhoto(slide: Element | null, distance: number): void {
    const photo = slide?.querySelector<HTMLElement>(PHOTO_PART);
    if (photo) {
        stop(photo);
        photo.style.translate = `${distance.toFixed(1)}px 0px`;
    }
}

export function letPhotoGo(slide: Element | null): void {
    const photo = slide?.querySelector<HTMLElement>(PHOTO_PART);
    const translate = photo?.style.translate;
    if (photo && translate) {
        photo.style.removeProperty('translate');
        photo.animate([{ translate }, { translate: REST }], RETURN);
    }
}

export function useSlideMoves(
    slide: RefObject<HTMLElement | null>,
    state: SlideState,
    shift: string,
    onGone: () => void,
): void {
    const previous = useRef(state);

    useLayoutEffect(() => {
        const before = previous.current;
        previous.current = state;
        const element = slide.current;
        const photo = element?.querySelector<HTMLElement>(PHOTO_PART);
        if (before === state || !element || !photo) {
            return;
        }
        const words = [...element.querySelectorAll<HTMLElement>(WORDS_PART)];
        const photoLook = {
            opacity: opacityOf(photo, before),
            translate: getComputedStyle(photo).translate,
        };
        const wordLooks = words.map((part) => opacityOf(part, before));
        for (const part of [photo, ...words]) {
            stop(part);
        }
        photo.style.removeProperty('translate');
        if (state === SlideState.Hidden) {
            return;
        }
        if (hasReducedMotion()) {
            if (state === SlideState.Leaving) {
                onGone();
            }
            return;
        }
        const isActive = state === SlideState.Active;
        const move = photo.animate(
            isActive
                ? [
                      before === SlideState.Hidden
                          ? { opacity: 0, translate: shift }
                          : photoLook,
                      { opacity: 1, translate: REST },
                  ]
                : [photoLook, { ...photoLook, opacity: 0 }],
            PHOTO,
        );
        for (const [place, part] of words.entries()) {
            part.animate(
                [
                    { opacity: wordLooks[place] ?? '0' },
                    { opacity: isActive ? 1 : 0 },
                ],
                isActive ? WORDS_IN : WORDS_OUT,
            );
        }
        if (isActive) {
            fadeLate(photo.querySelector('img'));
        } else {
            move.addEventListener('finish', onGone);
        }
    }, [onGone, shift, slide, state]);
}
