import { useTranslations } from 'next-intl';

import { cn } from '~/lib/utils';

import { spinnerLook } from './spinner-look';

function Spinner({ className, ...props }: React.ComponentProps<'span'>) {
    const t = useTranslations('common');

    return (
        <span
            data-slot="spinner"
            role="status"
            aria-label={t('busy')}
            className={cn(spinnerLook, className)}
            {...props}
        />
    );
}

export { Spinner };
