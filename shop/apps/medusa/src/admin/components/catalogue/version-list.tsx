import { Button, Container, Heading, Text, toast } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { momentText } from '~/admin/lib/moment-text';

import { Restored, useCatalogueSave, useVersions } from './catalogue-client.ts';

const FIRST_SHOWN = 5;

interface VersionListProps {
    readonly productId: string;
}

export function VersionList({ productId }: VersionListProps) {
    const [isWhole, setIsWhole] = useState(false);
    const [gone, setGone] = useState<readonly string[]>([]);
    const { t } = useTranslation('catalogue');
    const { data, isError } = useVersions(productId);
    const { isSaving, save } = useCatalogueSave();
    const newest = data?.[0]?.id ?? null;

    async function restore(id: string): Promise<void> {
        const outcome = await save({
            address: `/admin/shop/versions/${id}/restore`,
            body: { version: newest },
            confirmText: t('versions.restore'),
            title: t('form.sure'),
        });
        if (outcome.isSaved) {
            const restored = Restored.parse(outcome.answer);
            setGone(
                restored.gone.map(({ kind, name }) =>
                    [t(`versions.kinds.${kind}`), name]
                        .filter((part) => part !== null)
                        .join(': '),
                ),
            );
            toast.success(t('versions.restored'));
        }
    }

    const shown = isWhole ? data : data?.slice(0, FIRST_SHOWN);
    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading level="h2">{t('versions.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('versions.explanation')}
                </Text>
            </div>
            {gone.length > 0 && (
                <div className="px-6 py-4" role="alert">
                    <Text size="small" weight="plus">
                        {t('versions.gone')}
                    </Text>
                    <ul>
                        {gone.map((part) => (
                            <Text asChild key={part} size="small">
                                <li>{part}</li>
                            </Text>
                        ))}
                    </ul>
                </div>
            )}
            {shown === undefined ? (
                <Text className="px-6 py-4" size="small">
                    {t(isError ? 'form.failed' : 'form.wait')}
                </Text>
            ) : (
                <ul className="divide-y">
                    {shown.map(({ fields, id, person, time }) => (
                        <li
                            className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
                            key={id}
                        >
                            <div>
                                <Text size="small" weight="plus">
                                    {momentText(time)}
                                </Text>
                                <Text
                                    className="text-ui-fg-subtle"
                                    size="small"
                                >
                                    {person?.name ?? t('versions.noPerson')}
                                </Text>
                                {fields.length > 0 && (
                                    <Text size="small">
                                        {t('versions.changed', {
                                            fields: fields
                                                .map((field) =>
                                                    t(`fields.${field}.label`, {
                                                        defaultValue: field,
                                                    }),
                                                )
                                                .join(', '),
                                        })}
                                    </Text>
                                )}
                            </div>
                            {id === newest ? (
                                <Text size="small">{t('versions.now')}</Text>
                            ) : (
                                <Button
                                    isLoading={isSaving}
                                    onClick={() => void restore(id)}
                                    size="small"
                                    type="button"
                                    variant="secondary"
                                >
                                    {t('versions.restore')}
                                </Button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {!isWhole && (data?.length ?? 0) > FIRST_SHOWN && (
                <div className="px-6 py-4">
                    <Button
                        onClick={() => setIsWhole(true)}
                        size="small"
                        type="button"
                        variant="transparent"
                    >
                        {t('versions.all')}
                    </Button>
                </div>
            )}
        </Container>
    );
}
