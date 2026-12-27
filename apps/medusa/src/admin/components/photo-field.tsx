import { Button } from '@medusajs/ui';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useSiteAddress } from './catalogue/catalogue-client.ts';
import { PhotoButton } from './catalogue/photo-choice.tsx';
import { CustomField } from './fields.tsx';

const ShownPhoto = z.object({
    address: z.string(),
    alternativeText: z.string().default(''),
});

interface PhotoFieldProps {
    readonly name: string;
    readonly toValue?: (photo: Photo) => unknown;
}

export function toLinkedPhoto({ address, id }: Photo) {
    return { address, photo_id: id };
}

export function PhotoField({
    name,
    toValue = (photo) => photo,
}: PhotoFieldProps) {
    const onSite = useSiteAddress();
    const { t } = useTranslation('settings');
    return (
        <CustomField name={name}>
            {({ id, ...control }, value, onChange) => {
                const photo = ShownPhoto.safeParse(value).data;
                return (
                    <div
                        {...control}
                        className="flex flex-wrap items-center gap-3"
                    >
                        {photo && (
                            <img
                                alt={photo.alternativeText}
                                className="size-16 rounded-lg object-contain"
                                src={onSite(photo.address)}
                            />
                        )}
                        <PhotoButton
                            id={id}
                            onChoose={(chosen) => onChange(toValue(chosen))}
                            onSite={onSite}
                        />
                        {photo && (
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
                );
            }}
        </CustomField>
    );
}
