import type { privacy as source } from '@minomarkt/emails/texts/nl/privacy';
import type { Translated } from '@minomarkt/shared/translated';

export const privacy: Translated<typeof source> = {
    confirm: {
        button: 'Confirm request',
        copyText:
            'You asked for a copy of your data. Please confirm that this was you.',
        eraseKept:
            'We have to keep the amounts and dishes of your orders for 7 years for tax purposes. We do remove your name and contact details.',
        eraseText:
            'You asked us to erase your data. Please confirm that this was you.',
        subject: 'Confirm your request',
        title: 'Confirm that this was you',
    },
    erased: {
        kept: 'We only keep the amounts and dishes of your orders, because the tax office requires it. Your name and contact details are no longer with them.',
        text: 'Your data has been erased.',
        title: 'Your data has been erased',
    },
    ready: {
        button: 'Download my data',
        notAsked: 'Didn’t ask for this? Then please contact us.',
        text: 'The copy of your data is ready. You can download the file for {period}.',
        title: 'Your data is ready',
    },
};
