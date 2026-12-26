import { Button, Drawer, Input, Select, Text } from '@medusajs/ui';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';
import { FieldFrame } from './field-frame.tsx';
import { useSetting } from './fields.tsx';
import { useSettingsPlace } from './settings-context.ts';

const ALL_FOLDERS = 'all';

const FoundPhotos = z.object({
    folders: z.array(z.object({ id: z.string(), name: z.string() })),
    pages: z.number(),
    photos: z.array(Photo),
});

async function findPhotos(question: {
    readonly folder: string;
    readonly page: string;
    readonly word: string;
}): Promise<z.infer<typeof FoundPhotos>> {
    const asked = await askShop(
        `/admin/shop/photos?${new URLSearchParams(question)}`,
    );
    if (!asked.isDone) {
        throw new Error('The photos could not be read');
    }
    return FoundPhotos.parse(asked.answer);
}

function useSiteAddress(): (address: string) => string {
    const { siteAddress } = useSettingsPlace().facts;
    return (address) => new URL(address, siteAddress).href;
}

function PhotoChoice({ onChoose }: { onChoose: (photo: Photo) => void }) {
    const onSite = useSiteAddress();
    const [folder, setFolder] = useState(ALL_FOLDERS);
    const [page, setPage] = useState(1);
    const [word, setWord] = useState('');
    const wanted = useDeferredValue(word.trim());
    const { t } = useTranslation('settings');
    const question = {
        folder: folder === ALL_FOLDERS ? '' : folder,
        page: String(page),
        word: wanted,
    };
    const { data, isError } = useQuery({
        placeholderData: keepPreviousData,
        queryFn: () => findPhotos(question),
        queryKey: ['shop', 'photos', question],
    });
    return (
        <div className="flex flex-col gap-y-4">
            <Input
                aria-label={t('photos.search')}
                onChange={({ target }) => {
                    setPage(1);
                    setWord(target.value);
                }}
                placeholder={t('photos.search')}
                type="search"
                value={word}
            />
            <Select
                onValueChange={(chosen) => {
                    setPage(1);
                    setFolder(chosen);
                }}
                value={folder}
            >
                <Select.Trigger aria-label={t('photos.folder')}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    <Select.Item value={ALL_FOLDERS}>
                        {t('photos.allFolders')}
                    </Select.Item>
                    {data?.folders.map(({ id, name }) => (
                        <Select.Item key={id} value={id}>
                            {name}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
            {isError && <Text role="alert">{t('photos.failed')}</Text>}
            {data?.photos.length === 0 && <Text>{t('photos.none')}</Text>}
            <ul className="grid grid-cols-2 gap-3">
                {data?.photos.map((photo) => (
                    <li key={photo.id}>
                        <button
                            className="w-full disabled:opacity-50"
                            disabled={photo.alternativeText.trim() === ''}
                            onClick={() => onChoose(photo)}
                            type="button"
                        >
                            <img
                                alt={photo.alternativeText}
                                className="aspect-square w-full rounded-lg object-contain"
                                loading="lazy"
                                src={onSite(photo.address)}
                            />
                            <Text size="small">
                                {photo.alternativeText.trim() ||
                                    t('photos.needsText')}
                            </Text>
                        </button>
                    </li>
                ))}
            </ul>
            {data !== undefined && data.pages > 1 && (
                <div className="flex justify-between">
                    <Button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                        size="small"
                        type="button"
                        variant="secondary"
                    >
                        {t('photos.previous')}
                    </Button>
                    <Button
                        disabled={page >= data.pages}
                        onClick={() => setPage(page + 1)}
                        size="small"
                        type="button"
                        variant="secondary"
                    >
                        {t('photos.next')}
                    </Button>
                </div>
            )}
        </div>
    );
}

export function PhotoField({ name }: { readonly name: string }) {
    const onSite = useSiteAddress();
    const [isOpen, setIsOpen] = useState(false);
    const { frame, onChange, value } = useSetting(name);
    const { t } = useTranslation('settings');
    const photo = Photo.safeParse(value).data ?? null;
    return (
        <FieldFrame {...frame}>
            {({ id, ...control }) => (
                <div className="flex items-center gap-x-4" {...control}>
                    {photo !== null && (
                        <img
                            alt={photo.alternativeText}
                            className="size-20 rounded-lg object-contain"
                            src={onSite(photo.address)}
                        />
                    )}
                    <Drawer onOpenChange={setIsOpen} open={isOpen}>
                        <Drawer.Trigger asChild>
                            <Button
                                id={id}
                                size="small"
                                type="button"
                                variant="secondary"
                            >
                                {t('photos.choose')}
                            </Button>
                        </Drawer.Trigger>
                        <Drawer.Content>
                            <Drawer.Header>
                                <Drawer.Title>
                                    {t('photos.choose')}
                                </Drawer.Title>
                            </Drawer.Header>
                            <Drawer.Body className="overflow-y-auto">
                                <PhotoChoice
                                    onChoose={(chosen) => {
                                        onChange(chosen);
                                        setIsOpen(false);
                                    }}
                                />
                            </Drawer.Body>
                        </Drawer.Content>
                    </Drawer>
                    {photo !== null && (
                        <Button
                            onClick={() => onChange(null)}
                            size="small"
                            type="button"
                            variant="transparent"
                        >
                            {t('photos.remove')}
                        </Button>
                    )}
                </div>
            )}
        </FieldFrame>
    );
}
