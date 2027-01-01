'use client';

import { useLocale } from 'next-intl';
import { type ComponentProps, useCallback } from 'react';

import { forwardOf } from '~/lib/i18n/forward';

const STEPS: ReadonlyMap<string, number> = new Map([
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
]);

export function LinksWithArrows(props: ComponentProps<'ul'>) {
    const forward = forwardOf(useLocale());

    const follow = useCallback(
        (list: HTMLUListElement) => {
            const move = (event: KeyboardEvent): void => {
                const { altKey, ctrlKey, key, metaKey, shiftKey, target } =
                    event;
                const step = STEPS.get(key);
                if (
                    step === undefined ||
                    altKey ||
                    ctrlKey ||
                    metaKey ||
                    shiftKey ||
                    !(target instanceof HTMLAnchorElement)
                ) {
                    return;
                }
                const links = [...list.querySelectorAll('a')];
                event.preventDefault();
                links[links.indexOf(target) + step * forward]?.focus();
            };
            list.addEventListener('keydown', move);
            return () => {
                list.removeEventListener('keydown', move);
            };
        },
        [forward],
    );

    return <ul {...props} ref={follow} />;
}
