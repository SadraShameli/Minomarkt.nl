import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Call {phone}',
    general: 'Something went wrong. Please try again.',
    missingPart: 'This part couldn’t be loaded.',
    outdated: 'The shop has just been updated. Reload the page and try again.',
    page: 'This page couldn’t be loaded. Try again or give us a call.',
    reload: 'Reload the page',
    reloadAnyway: 'Reload anyway',
    retry: 'Try again',
    title: 'Something went wrong',
    tooSlow: 'This is taking too long. Check your internet and try again.',
    typedIsLost: 'You’ll lose everything you’ve entered.',
    undo: 'Undo',
};
