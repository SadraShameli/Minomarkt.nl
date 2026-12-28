import { defineRouteConfig } from '@medusajs/admin-sdk';
import { EyeSlash } from '@medusajs/icons';
import { Container, Heading, Input, Text } from '@medusajs/ui';
import { type ReactNode, useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    AvailabilitySwitch,
    DeliveryReminder,
    useAvailability,
} from '~/admin/components/catalogue/availability-switch';
import { NotRead } from '~/admin/components/not-read';
import { OldContent } from '~/admin/components/old-content';
import { ASKS_AGAIN } from '~/admin/lib/fresh';
import { hideSearchIcon } from '~/admin/lib/search-icon';
import type { AvailabilityItem } from '~/workflows/catalogue/availability';

interface AvailabilitySearchProps {
    readonly found: readonly AvailabilityItem[];
    readonly isReading: boolean;
    readonly onRefused: () => void;
    readonly onWords: (words: string) => void;
    readonly reminder: ReactNode;
    readonly words: string;
}

function AvailabilitySearch({
    found,
    isReading,
    onRefused,
    onWords,
    reminder,
    words,
}: AvailabilitySearchProps) {
    const { t } = useTranslation('catalogue');
    const isAsked = words.trim() !== '';
    return (
        <section>
            <div
                className="flex flex-col gap-y-3 px-6 py-4"
                ref={hideSearchIcon}
            >
                <Heading level="h2">{t('availability.search')}</Heading>
                <Input
                    aria-label={t('availability.search')}
                    maxLength={100}
                    onChange={({ target }) => onWords(target.value)}
                    placeholder={t('availability.example')}
                    type="search"
                    value={words}
                />
                {isAsked && found.length === 0 && (
                    <Text aria-busy={isReading} role="status" size="small">
                        {t(isReading ? 'form.wait' : 'availability.notFound')}
                    </Text>
                )}
            </div>
            {isAsked && (
                <AvailabilityList
                    items={found}
                    label={t('availability.found')}
                    onRefused={onRefused}
                    reminder={reminder}
                />
            )}
        </section>
    );
}

interface AvailabilityListProps {
    readonly items: readonly AvailabilityItem[];
    readonly label: string;
    readonly onRefused: () => void;
    readonly reminder?: ReactNode;
}

function AvailabilityList({
    items,
    label,
    onRefused,
    reminder,
}: AvailabilityListProps) {
    const { t } = useTranslation('catalogue');
    return (
        <ul aria-label={label} className="divide-y">
            {items.map((item) => (
                <li className="flex flex-col gap-y-3 px-6 py-4" key={item.id}>
                    <div>
                        <Text weight="plus">{item.name}</Text>
                        <Text className="text-ui-fg-subtle" size="small">
                            {t(`availability.kinds.${item.kind}`, {
                                place: item.place ?? '',
                            })}
                        </Text>
                    </div>
                    <AvailabilitySwitch item={item} onRefused={onRefused}>
                        {reminder}
                    </AvailabilitySwitch>
                </li>
            ))}
        </ul>
    );
}

function OffList({
    items,
    onRefused,
    reminder,
}: Omit<AvailabilityListProps, 'label'>) {
    const { t } = useTranslation('catalogue');
    return (
        <section>
            <div className="flex flex-col gap-y-2 px-6 py-4">
                <Heading level="h2">{t('availability.off')}</Heading>
                {items.length === 0 ? (
                    <Text role="status" size="small">
                        {t('availability.allOn')}
                    </Text>
                ) : (
                    reminder
                )}
            </div>
            <AvailabilityList
                items={items}
                label={t('availability.off')}
                onRefused={onRefused}
            />
        </section>
    );
}

export default function AvailabilityPage() {
    const { t } = useTranslation('catalogue');
    const [words, setWords] = useState('');
    const asked = useDeferredValue(words.trim());
    const query = useAvailability({ words: asked }, ASKS_AGAIN);
    const { data, isPlaceholderData, refetch } = query;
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
                <NotRead className="px-6 py-4" query={query} />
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
