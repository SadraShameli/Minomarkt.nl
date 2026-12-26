import { defineRouteConfig } from '@medusajs/admin-sdk';
import { EyeSlash } from '@medusajs/icons';
import { Container, Heading, Text } from '@medusajs/ui';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LiveKind } from '../../../lib/live-change.ts';
import { AvailabilitySearch } from '../../components/catalogue/availability-search.tsx';
import {
    AVAILABILITY_KEY,
    DeliveryReminder,
    useAvailability,
} from '../../components/catalogue/availability-switch.tsx';
import { OffList } from '../../components/catalogue/off-list.tsx';
import { useLive } from '../../lib/live.ts';

export default function AvailabilityPage() {
    const { t } = useTranslation('catalogue');
    const [words, setWords] = useState('');
    const asked = useDeferredValue(words.trim());
    const { data, isError, isPlaceholderData, refetch } = useAvailability({
        words: asked,
    });
    useLive([LiveKind.Settings], [AVAILABILITY_KEY]);
    const reminder = <DeliveryReminder address={data?.deliveryUrl ?? ''} />;
    const readAgain = (): void => void refetch();

    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading>{t('availability.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('availability.explanation')}
                </Text>
            </div>
            {(data === undefined || isError) && (
                <Text
                    className="px-6 py-4"
                    role={isError ? 'alert' : 'status'}
                    size="small"
                >
                    {t(isError ? 'availability.failed' : 'form.wait')}
                </Text>
            )}
            {data && (
                <>
                    <OffList
                        items={data.off}
                        onRefused={readAgain}
                        reminder={reminder}
                    />
                    <AvailabilitySearch
                        found={data.found}
                        isReading={isPlaceholderData || asked !== words.trim()}
                        onRefused={readAgain}
                        onWords={setWords}
                        reminder={reminder}
                        words={words}
                    />
                </>
            )}
        </Container>
    );
}

export const config = defineRouteConfig({
    icon: EyeSlash,
    label: 'availability.title',
    translationNs: 'catalogue',
});
