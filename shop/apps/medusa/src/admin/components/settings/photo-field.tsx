import { Button, Drawer, Input, Text } from '@medusajs/ui';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';
import { FieldFrame } from './field-frame.tsx';
import { useSetting } from './fields.tsx';

const FoundPhotos = z.object({ photos: z.array(Photo) });

async function findPhotos(name: string): Promise<readonly Photo[]> {
    const asked = await askShop(
        `/admin/shop/photos?${new URLSearchParams({ name })}`,
    );
    if (!asked.isDone) {
        throw new Error('The photos could not be read');
    }
    return FoundPhotos.parse(asked.answer).photos;
}

function PhotoChoice({ onChoose }: { onChoose: (photo: Photo) => void }) {
    const [name, setName] = useState('');
    const wanted = useDeferredValue(name.trim());
    const { t } = useTranslation('settings');
    const { data, isError } = useQuery({
        queryFn: () => findPhotos(wanted),
        queryKey: ['shop', 'photos', wanted],
    });
    return (
        <div className="flex flex-col gap-y-4">
            <Input
                aria-label={t('photos.search')}
                onChange={({ target }) => setName(target.value)}
                placeholder={t('photos.search')}
                type="search"
                value={name}
            />
            {isError && <Text role="alert">{t('photos.failed')}</Text>}
            {data?.length === 0 && <Text>{t('photos.none')}</Text>}
            <ul className="grid grid-cols-2 gap-3">
                {data?.map((photo) => (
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
                                src={photo.address}
                            />
                            <Text size="small">
                                {photo.alternativeText.trim() ||
                                    t('photos.needsText')}
                            </Text>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function PhotoField({ name }: { readonly name: string }) {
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
                            src={photo.address}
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
