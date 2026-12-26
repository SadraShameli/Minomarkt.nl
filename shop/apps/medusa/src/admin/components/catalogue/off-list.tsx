import { Heading, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { AvailabilityItem } from '../../../workflows/catalogue/availability.ts';
import { AvailabilitySwitch } from './availability-switch.tsx';

interface AvailabilityListProps {
    readonly items: readonly AvailabilityItem[];
    readonly label: string;
    readonly onRefused: () => void;
    readonly reminder?: ReactNode;
}

export function AvailabilityList({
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

export function OffList({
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
