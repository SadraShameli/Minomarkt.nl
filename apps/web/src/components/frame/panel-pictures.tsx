'use client';

import type { Photo as PhotoView } from '@minomarkt/shared/shapes/catalogue';
import { type RefCallback, useCallback, useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { Photo } from '~/components/photo/photo';

const DURATION = 520;
const TRAILING_DISTANCE = 30;
const SIZES = 'min(46vh, 34vw, 430px)';

interface Direction {
    readonly x: number;
    readonly y: number;
}

interface Shown {
    readonly link: Element | null;
    readonly photoId: string | null;
}

function directionBetween(from: Element, to: Element): Direction {
    const start = from.getBoundingClientRect();
    const end = to.getBoundingClientRect();
    const x = end.left - start.left;
    const y = end.top - start.top;

    return Math.abs(x) > Math.abs(y)
        ? { x: Math.sign(x), y: 0 }
        : { x: 0, y: y >= 0 ? 1 : -1 };
}

function offset({ x, y }: Direction, distance: number): string {
    return `${x * distance}% ${y * distance}%`;
}

function settle(place: HTMLElement, shown: HTMLElement): void {
    for (const picture of place.querySelectorAll<HTMLElement>(
        '[data-picture]',
    )) {
        if (picture === shown) {
            continue;
        }
        delete picture.dataset.shown;
        for (const animation of picture.getAnimations()) {
            animation.cancel();
        }
    }
}

export function usePanelPictures(firstPhotoId: string | null) {
    const place = useRef<HTMLDivElement>(null);
    const layer = useRef(1);
    const shown = useRef<Shown>({ link: null, photoId: firstPhotoId });

    const startIn = useCallback(
        (element: HTMLDivElement | null): void => {
            place.current = element;
            layer.current = 1;
            shown.current = { link: null, photoId: firstPhotoId };
        },
        [firstPhotoId],
    );

    const pictureOf = (photoId: string | null) =>
        [
            ...(place.current?.querySelectorAll<HTMLElement>(
                '[data-picture]',
            ) ?? []),
        ].find(({ dataset }) => dataset.picture === photoId);

    const slide = (
        previous: HTMLElement | undefined,
        next: HTMLElement,
        direction: Direction,
    ) => {
        layer.current += 1;
        next.style.zIndex = String(layer.current);
        next.dataset.shown = '';
        const settleNext = () => {
            if (
                place.current &&
                shown.current.photoId === next.dataset.picture
            ) {
                settle(place.current, next);
            }
        };
        if (hasReducedMotion()) {
            settleNext();
            return;
        }
        const timing = {
            duration: DURATION,
            easing: `cubic-bezier(${Easing.Soft.join(', ')})`,
        };
        for (const animation of next.getAnimations()) {
            animation.cancel();
        }
        previous?.animate(
            { translate: offset(direction, TRAILING_DISTANCE) },
            { ...timing, fill: 'forwards' },
        );
        next.animate(
            [{ translate: offset(direction, -100) }, { translate: '0 0' }],
            timing,
        ).onfinish = settleNext;
    };

    const follow = (link: Element, photoId: string | null) => {
        const before = shown.current;
        const isOtherPhoto = photoId !== null && photoId !== before.photoId;
        shown.current = {
            link,
            photoId: isOtherPhoto ? photoId : before.photoId,
        };
        const next = isOtherPhoto ? pictureOf(photoId) : undefined;
        if (!next) {
            return;
        }
        const direction = directionBetween(before.link ?? link, link);
        const show = () => {
            if (shown.current.photoId === photoId) {
                slide(pictureOf(before.photoId), next, direction);
            }
        };
        const image = next.querySelector('img');
        if (image) {
            void image.decode().then(show, show);
        } else {
            show();
        }
    };

    return { follow, startIn };
}

export function PanelPictures({
    photos,
    startIn,
}: {
    readonly photos: readonly PhotoView[];
    readonly startIn: RefCallback<HTMLDivElement>;
}) {
    return (
        <div
            className="relative isolate aspect-square overflow-clip rounded-corner-28-32"
            ref={startIn}
        >
            {photos.map((photo, order) => (
                <div
                    className="invisible absolute inset-0 data-shown:visible data-shown:z-1"
                    data-picture={photo.id}
                    data-shown={order === 0 ? '' : undefined}
                    key={photo.id}
                >
                    <Photo
                        boxShape={1}
                        photo={{ ...photo, alternativeText: '' }}
                        sizes={SIZES}
                    />
                </div>
            ))}
        </div>
    );
}
