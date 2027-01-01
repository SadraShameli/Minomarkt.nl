import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';

import { Label } from '~/components/ui/label';

export function TrapField({
    id,
    ...input
}: Pick<ComponentProps<'input'>, 'name' | 'ref'> & {
    readonly id: string;
}) {
    const t = useTranslations('common');

    return (
        <div
            aria-hidden
            className="absolute -start-[10000px] size-px overflow-hidden"
        >
            <Label htmlFor={id}>{t('trap')}</Label>
            <input
                {...input}
                autoComplete="off"
                data-1p-ignore
                data-bwignore="true"
                data-form-type="other"
                data-lpignore="true"
                id={id}
                tabIndex={-1}
            />
        </div>
    );
}
