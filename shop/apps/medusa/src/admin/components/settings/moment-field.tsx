import { Input } from '@medusajs/ui';
import { useState } from 'react';

import { fromLocal, toLocal } from '../../lib/local-moment.ts';
import { CALM_WHEN_WRONG, FieldFrame } from './field-frame.tsx';
import { useSetting } from './fields.tsx';

export function MomentField({ name }: { readonly name: string }) {
    const { frame, onBlur, onChange, ref, value } = useSetting(name);
    const [text, setText] = useState(
        typeof value === 'string' && value !== '' ? toLocal(value) : '',
    );
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        setText(target.value);
                        onChange(
                            target.value === ''
                                ? null
                                : (fromLocal(target.value) ?? target.value),
                        );
                    }}
                    ref={ref}
                    type="datetime-local"
                    value={text}
                />
            )}
        </FieldFrame>
    );
}
