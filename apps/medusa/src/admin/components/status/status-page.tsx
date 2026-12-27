import { Container, Heading, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { useTranslation } from 'react-i18next';

import { NotRead } from '../not-read.tsx';
import { OldContent } from '../old-content.tsx';
import { SystemActions } from '../settings/system-actions.tsx';
import { Attention } from './attention.tsx';
import { Block } from './block.tsx';
import { Connections } from './connections.tsx';
import { Jobs } from './jobs.tsx';
import { Alerts, FailedMessages, MessageCounts } from './messages.tsx';
import { Printers } from './printers.tsx';
import {
    LOOK_EVERY_MS,
    type ShopStatus,
    useShopStatus,
} from './read-status.ts';
import { Telegram } from './telegram.tsx';

function Failed({
    isOwner,
    messages,
}: {
    readonly isOwner: boolean;
    readonly messages: ShopStatus['failed'];
}) {
    return (
        <Block name="failed" part={{ content: messages, isRead: true }}>
            {(content) => (
                <FailedMessages isOwner={isOwner} messages={content} />
            )}
        </Block>
    );
}

export function StatusPage() {
    const { t } = useTranslation('settings');
    const query = useShopStatus();
    const { data } = query;
    if (data === undefined) {
        return (
            <Container>
                <NotRead query={query} />
            </Container>
        );
    }
    const { failed, status } = data;
    if (status === null) {
        return <Failed isOwner={false} messages={failed} />;
    }
    return (
        <div className="flex flex-col gap-y-3">
            <OldContent everyMs={LOOK_EVERY_MS} query={query} />
            <Container>
                <Heading>{t('status.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('status.readAt', { time: momentText(status.readAt) })}
                </Text>
            </Container>
            <Attention concerns={status.attention} />
            <Failed isOwner messages={failed} />
            <Block name="messages" part={status.messages}>
                {({ counts }) => <MessageCounts counts={counts} />}
            </Block>
            <Block name="alerts" part={status.messages}>
                {({ alerts }) => <Alerts alerts={alerts} />}
            </Block>
            <Block name="jobs" part={status.jobs}>
                {(jobs) => <Jobs jobs={jobs} />}
            </Block>
            <Block name="telegram" part={status.telegram}>
                {(telegram) => <Telegram {...telegram} />}
            </Block>
            <Block name="printers" part={status.printers}>
                {(printers) => <Printers printers={printers} />}
            </Block>
            <Block name="connections" part={status.connections}>
                {(connections) => <Connections {...connections} />}
            </Block>
            <SystemActions />
        </div>
    );
}
