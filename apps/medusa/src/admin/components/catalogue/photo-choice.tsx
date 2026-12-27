import { Button, Drawer, Input, Select, Text } from '@medusajs/ui';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import type { ChosenPhoto } from '~/workflows/catalogue/schemas';

import { askShop } from '../access/ask-shop.ts';
import { labelIdOf } from '../settings/field-frame.tsx';
import { useSiteAddress } from './catalogue-client.ts';
import { OrderList } from './order-list.tsx';

const ALL_FOLDERS = 'all';

const FoundPhotos = z.object({
    folders: z.array(z.object({ id: z.string(), name: z.string() })),
    pages: z.number(),
    photos: z.array(Photo),
});

async function findPhotos(question: {
    readonly folder?: string;
    readonly page: string;
    readonly word?: string;
}): Promise<z.infer<typeof FoundPhotos>> {
    const filled = Object.entries(question).filter(([, value]) => value !== '');
    const asked = await askShop(
        `/admin/shop/photos?${new URLSearchParams(filled)}`,
    );
    if (!asked.isDone) {
        throw new Error('The photos could not be read');
    }
    return FoundPhotos.parse(asked.answer);
}

interface PhotoPickerProps {
    readonly onChoose: (photo: Photo) => void;
    readonly onSite: (address: string) => string | undefined;
}

function PhotoPicker({ onChoose, onSite }: PhotoPickerProps) {
    const [folder, setFolder] = useState(ALL_FOLDERS);
    const [page, setPage] = useState(1);
    const [word, setWord] = useState('');
    const wanted = useDeferredValue(word.trim());
    const { t } = useTranslation('settings');
    const question = {
        page: String(page),
        ...(folder !== ALL_FOLDERS && { folder }),
        ...(wanted !== '' && { word: wanted }),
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

interface PhotoButtonProps extends PhotoPickerProps {
    readonly id?: string;
}

export function PhotoButton({ id, onChoose, onSite }: PhotoButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const textId = useId();
    const { t } = useTranslation('settings');
    return (
        <Drawer onOpenChange={setIsOpen} open={isOpen}>
            <Drawer.Trigger asChild>
                <Button
                    aria-labelledby={
                        id === undefined
                            ? undefined
                            : `${labelIdOf(id)} ${textId}`
                    }
                    id={id}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    <span id={textId}>{t('photos.choose')}</span>
                </Button>
            </Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{t('photos.choose')}</Drawer.Title>
                </Drawer.Header>
                <Drawer.Body className="overflow-y-auto">
                    <PhotoPicker
                        onChoose={(chosen) => {
                            onChoose(chosen);
                            setIsOpen(false);
                        }}
                        onSite={onSite}
                    />
                </Drawer.Body>
            </Drawer.Content>
        </Drawer>
    );
}

export function toChosenPhoto(photo: Photo): ChosenPhoto {
    const { address, alternativeText, focus, height, id, width } = photo;
    return { address, alternativeText, focus, height, photo_id: id, width };
}

interface PhotoChoiceProps {
    readonly id?: string;
    readonly onChange: (photos: ChosenPhoto[]) => void;
    readonly photos: readonly ChosenPhoto[];
}

export function PhotoChoice({ id, onChange, photos }: PhotoChoiceProps) {
    const onSite = useSiteAddress();
    const { t } = useTranslation('catalogue');
    const nameOf = ({ alternativeText = '' }: ChosenPhoto): string =>
        alternativeText || t('photos.noText');

    function add(photo: Photo): void {
        if (!photos.some(({ photo_id }) => photo_id === photo.id)) {
            onChange([...photos, toChosenPhoto(photo)]);
        }
    }

    return (
        <div className="flex flex-col gap-y-3">
            <OrderList
                items={photos}
                keyOf={({ address }) => address}
                label={t('photos.order')}
                mayRemove
                nameOf={nameOf}
                onChange={onChange}
            >
                {(photo, index) => (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <img
                            alt=""
                            className="size-16 rounded-lg object-contain"
                            src={onSite(photo.address)}
                        />
                        <div className="min-w-32 flex-1">
                            {index === 0 && (
                                <Text size="small" weight="plus">
                                    {t('photos.first')}
                                </Text>
                            )}
                            <Text size="small">{nameOf(photo)}</Text>
                        </div>
                    </div>
                )}
            </OrderList>
            <div>
                <PhotoButton id={id} onChoose={add} onSite={onSite} />
            </div>
        </div>
    );
}
