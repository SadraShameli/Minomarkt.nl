import { Alert } from '@medusajs/ui';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
    KeyState,
    type SettingsFormValues,
    useSettingsPlace,
} from './settings-context.ts';

export function useSettingValue(name: string): unknown {
    const { control } = useFormContext<SettingsFormValues>();
    return useWatch({ control, name: `content.${name}` });
}

export function useHasKey(name: string): boolean {
    const { control } = useFormContext<SettingsFormValues>();
    const { keyStates } = useSettingsPlace();
    const typed: unknown = useWatch({ control, name: `keys.${name}` });
    return (
        keyStates[name] === KeyState.Set ||
        (typeof typed === 'string' && typed.trim() !== '')
    );
}

interface NoticeProps {
    readonly isWarning?: boolean;
    readonly name: string;
    readonly when?: boolean;
}

export function Notice({ isWarning = false, name, when = true }: NoticeProps) {
    const { group } = useSettingsPlace();
    const { t } = useTranslation('settings');
    return when ? (
        <Alert variant={isWarning ? 'warning' : 'info'}>
            {t(`notices.${group}.${name}`)}
        </Alert>
    ) : null;
}
