import { Heading, Input, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { AvailabilityItem } from '../../../workflows/catalogue/availability.ts';
import { AvailabilityList } from './off-list.tsx';

interface AvailabilitySearchProps {
    readonly found: readonly AvailabilityItem[];
    readonly isReading: boolean;
    readonly onRefused: () => void;
    readonly onWords: (words: string) => void;
    readonly reminder: ReactNode;
    readonly words: string;
}

export function AvailabilitySearch({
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
            <div className="flex flex-col gap-y-3 px-6 py-4">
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
                    <Text role="status" size="small">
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
