import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

import { pickParts } from '~/lib/i18n/message-parts';
import type { MessagePart } from '~/lib/i18n/messages';

import { MoreMessages } from './more-messages';

export async function PartMessages({
    children,
    parts,
}: {
    readonly children: ReactNode;
    readonly parts: readonly MessagePart[];
}) {
    return (
        <MoreMessages messages={pickParts(await getMessages(), parts)}>
            {children}
        </MoreMessages>
    );
}
