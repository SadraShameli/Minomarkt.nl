'use client';

import { useLocale } from 'next-intl';
import type { ComponentProps, KeyboardEvent } from 'react';

import { forwardOf } from '~/lib/i18n/forward';

const STEPS: ReadonlyMap<string, number> = new Map([
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
]);

export function LinksWithArrows(props: ComponentProps<'ul'>) {
    const forward = forwardOf(useLocale());

    const move = (event: KeyboardEvent<HTMLUListElement>): void => {
        const { altKey, ctrlKey, key, metaKey, shiftKey } = event;
        if (altKey || ctrlKey || metaKey || shiftKey) {
            return;
        }
        const step = STEPS.get(key);
        const links = [...event.currentTarget.querySelectorAll('a')];
        const place = links.findIndex((link) => link === event.target);
        if (step !== undefined && place !== -1) {
            event.preventDefault();
            links[place + step * forward]?.focus();
        }
    };

    return <ul onKeyDown={move} {...props} />;
}
