import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'Accept',
    alwaysOn: 'Always on',
    choosePerKind: 'Choose by type',
    chosen: 'Statistics are {statistics, select, true {on} other {off}}. Marketing is {marketing, select, true {on} other {off}}. You can change this here at any time.',
    chosenTitle: 'Your choice',
    close: 'Close',
    explanation: {
        afterYes:
            'Other statistics and marketing only start after you say yes.',
        anyTime:
            'Cloudflare does measure right away, without cookies. You can change this at any time.',
        untilRefused:
            'We use Google Analytics and track which sites orders come from until you decline.',
    },
    kinds: {
        functional: {
            text: 'Needed for features such as your cart to work.',
            title: 'Functional',
        },
        marketing: {
            text: 'Builds a profile for ads, also on other sites, shows Google Maps and lets Google ask for a review after your order. Only starts when you say yes.',
            title: 'Marketing',
        },
        statistics: {
            text: 'We use Google Analytics and track which sites orders come from until you decline. Clarity, Algolia statistics and Sentry recordings only start when you say yes.',
            title: 'Statistics',
        },
    },
    next: 'Next',
    off: 'Off',
    on: 'On',
    open: 'Manage consent',
    policy: 'Cookie policy',
    previous: 'Previous',
    progress: '{card} of {cards}',
    refuse: 'Decline',
    save: 'Save choice',
    saved: 'Your choice is saved. Statistics {statistics, select, true {on} other {off}}, marketing {marketing, select, true {on} other {off}}. You can always change this under Cookie policy.',
    switchSaved: 'Saved',
    title: 'We use cookies',
    withoutScripts: 'Without JavaScript you cannot make a choice here.',
};
