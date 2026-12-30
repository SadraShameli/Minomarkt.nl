'use client';

import type { ComponentProps, FocusEvent } from 'react';

function showWholeTicket({ target }: FocusEvent): void {
    if (target.matches(':focus-visible')) {
        target
            .closest('li')
            ?.scrollIntoView({ block: 'nearest', inline: 'start' });
    }
}

export function TicketRow(props: Omit<ComponentProps<'ul'>, 'onFocus'>) {
    return <ul {...props} onFocus={showWholeTicket} />;
}
