'use client';

import { useEffect, useEffectEvent } from 'react';

import { Icon, IconName } from '~/components/icons';
import { Alert, AlertContent } from '~/components/ui/alert';
import { writeCookie } from '~/features/consent/write-cookie';

import { MessageSource, MessageType, showMessage } from './messages';
import { PASSED_COOKIE, type PassedMessage } from './passed-message';

const MARKS = {
    [MessageType.Error]: IconName.Alert,
    [MessageType.Info]: IconName.Info,
    [MessageType.Success]: IconName.Check,
} as const;

export function PassedMessageList({
    messages,
}: {
    readonly messages: readonly PassedMessage[];
}) {
    const show = useEffectEvent(() => {
        writeCookie(PASSED_COOKIE, '', 0);
        for (const message of messages) {
            showMessage({
                ...message,
                source: MessageSource.Page,
                stays: true,
            });
        }
    });

    useEffect(() => {
        show();
    }, []);

    return (
        <div className="fixed inset-x-4 bottom-[calc(116px+env(safe-area-inset-bottom,0px))] z-39 mx-auto grid max-h-[40svh] w-fit gap-2 overflow-y-auto rounded-[24px] shadow-float not-noscript:hidden desktop:bottom-[calc(132px+env(safe-area-inset-bottom,0px))]">
            {messages.map(({ kind, link, text }) => (
                <Alert
                    key={text}
                    variant={
                        kind === MessageType.Error ? 'destructive' : 'info'
                    }
                >
                    <Icon name={MARKS[kind]} />
                    <AlertContent>
                        <p>{text}</p>
                        {link && (
                            <a className="self-start" href={link.address}>
                                {link.text}
                            </a>
                        )}
                    </AlertContent>
                </Alert>
            ))}
        </div>
    );
}
