import { Button } from '@medusajs/ui';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { useTranslation } from 'react-i18next';

import { PhotoButton } from '../catalogue/photo-choice.tsx';
import { FieldFrame } from './field-frame.tsx';
import { useSetting } from './fields.tsx';
import { useSettingsPlace } from './settings-context.ts';

function useSiteAddress(): (address: string) => string {
    const { siteAddress } = useSettingsPlace().facts;
    return (address) => new URL(address, siteAddress).href;
}

export function PhotoField({ name }: { readonly name: string }) {
    const onSite = useSiteAddress();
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
                    <PhotoButton
                        id={id}
                        onChoose={onChange}
                        onSite={onSite}
                    />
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
