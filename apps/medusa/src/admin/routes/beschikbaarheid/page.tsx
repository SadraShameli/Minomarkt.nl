import { defineRouteConfig } from '@medusajs/admin-sdk';
import { EyeSlash } from '@medusajs/icons';
import { Container, Heading, Text } from '@medusajs/ui';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvailabilitySearch } from '~/admin/components/catalogue/availability-search';
import {
    AVAILABILITY_KEY,
    DeliveryReminder,
    useAvailability,
} from '~/admin/components/catalogue/availability-switch';
import { OffList } from '~/admin/components/catalogue/off-list';
import { OldContent } from '~/admin/components/old-content';
import { useLive } from '~/admin/lib/live';
import { LiveKind } from '~/lib/live-change';

export default function AvailabilityPage() {
    const { t } = useTranslation('catalogue');
    const [words, setWords] = useState('');
    const asked = useDeferredValue(words.trim());
    const query = useAvailability({ words: asked });
    const { data, isError, isPlaceholderData, refetch } = query;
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
            <OldContent className="mx-6 my-4" query={query} />
            {data === undefined && (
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
