import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Call {phone}',
    general: 'Something went wrong. Please try again.',
    page: 'This page couldn’t be loaded. Try again or give us a call.',
    retry: 'Try again',
    title: 'Something went wrong',
};
