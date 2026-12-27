import { Input, StatusBadge } from '@medusajs/ui';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { CALM_WHEN_WRONG, FieldFrame } from './field-frame.tsx';
import {
    KeyState,
    type SettingsFormValues,
    textKeyOf,
    useSettingsPlace,
} from './settings-context.ts';

interface KeyFieldProps {
    readonly name: string;
    readonly note?: string;
    readonly textName?: string;
}

export function KeyStateBadge({ name }: { readonly name: string }) {
    const { keyStates } = useSettingsPlace();
    const { t } = useTranslation('settings');
    const state = keyStates[name] ?? KeyState.Missing;
    return (
        <StatusBadge color={state === KeyState.Set ? 'green' : 'orange'}>
            {t(`keyStates.${state}`)}
        </StatusBadge>
    );
}

export function KeyField({ name, note, textName = name }: KeyFieldProps) {
    const { group } = useSettingsPlace();
    const { control } = useFormContext<SettingsFormValues>();
    const { t } = useTranslation('settings');
    const { field, fieldState } = useController({
        control,
        defaultValue: '',
        name: `keys.${name}`,
    });
    const textKey = textKeyOf(group, textName);
    return (
        <FieldFrame
            hint={
                <div className="flex flex-wrap items-center gap-2">
                    <KeyStateBadge name={name} />
                    {note}
                    <span>
                        {t(`${textKey}.hint`, {
                            defaultValue: t('form.keyStays'),
                        })}
                    </span>
                </div>
            }
            isEmpty={field.value === ''}
            isWrong={fieldState.invalid}
            textKey={textKey}
        >
            {(props) => (
                <Input
                    {...props}
                    {...field}
                    autoComplete="off"
                    className={CALM_WHEN_WRONG}
                    spellCheck={false}
                    translations={{
                        hidePassword: t('form.hideKey'),
                        showPassword: t('form.showKey'),
                    }}
                    type="password"
                />
            )}
        </FieldFrame>
    );
}
