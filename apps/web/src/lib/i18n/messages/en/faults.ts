import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Call {phone}',
    confirmHuman: 'Confirm that you are not a robot.',
    general: 'Something went wrong. Please try again.',
    leaveAnyway: 'Leave anyway',
    leaveTitle: 'Leave this page?',
    missingPart: 'This part couldn’t be loaded.',
    noInternet: 'You’re offline. Please try again in a moment.',
    notVerified:
        'We could not check that you are not a robot. Please try again.',
    number: 'Error number:',
    outdated: 'The shop has just been updated. Reload the page and try again.',
    page: 'This page couldn’t be loaded. Try again or give us a call.',
    reload: 'Reload the page',
    reloadAnyway: 'Reload anyway',
    retry: 'Try again',
    stay: 'Stay',
    title: 'Something went wrong',
    tooSlow: 'This is taking too long. Check your internet and try again.',
    typedIsLost: 'You’ll lose everything you’ve entered.',
    undo: 'Undo',
};
