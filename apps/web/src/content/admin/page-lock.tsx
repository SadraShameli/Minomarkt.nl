'use client';

import { TextInput, useField, withCondition } from '@payloadcms/ui';
import type { TextFieldClientProps } from 'payload';

const NAME_WITHOUT_LOGIN = 'reader-word';

function PageLockField({
    field: { admin, label },
    path: pathOfField,
    readOnly = false,
}: TextFieldClientProps) {
    const { disabled, setValue, value } = useField<string | null>({
        potentiallyStalePath: pathOfField,
    });

    return (
        <TextInput
            {...(admin?.description && { description: admin.description })}
            {...(label && { label })}
            htmlAttributes={{ autoComplete: 'off' }}
            onChange={({
                target,
            }: {
                readonly target: { readonly value: string };
            }) => setValue(target.value)}
            path={NAME_WITHOUT_LOGIN}
            readOnly={readOnly || disabled}
            value={value ?? ''}
        />
    );
}

export const PageLock = withCondition(PageLockField);
