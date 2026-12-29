'use client';

import { FormKind } from '@minomarkt/shared/values/requests';
import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';

import { askedAgain } from '~/components/late-part';

const CateringForm = dynamic(
    askedAgain(async () => (await import('./catering-form')).CateringForm),
);
const PlainForm = dynamic(
    askedAgain(async () => (await import('./request-form')).RequestForm),
);

export function RequestForm(props: ComponentProps<typeof CateringForm>) {
    return props.form === FormKind.Catering ? (
        <CateringForm {...props} />
    ) : (
        <PlainForm {...props} />
    );
}
