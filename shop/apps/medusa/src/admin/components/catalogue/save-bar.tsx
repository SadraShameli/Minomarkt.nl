import { Button, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

interface SaveBarProps {
    readonly isDirty: boolean;
    readonly isSaving: boolean;
    readonly onReset: () => void;
}

export function SaveBar({ isDirty, isSaving, onReset }: SaveBarProps) {
    const { t } = useTranslation('catalogue');
    return isDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
            <Text className="text-ui-fg-subtle" role="status" size="small">
                {t('form.notSaved')}
            </Text>
            <div className="flex gap-x-2">
                <Button
                    disabled={isSaving}
                    onClick={onReset}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t('form.reset')}
                </Button>
                <Button isLoading={isSaving} size="small" type="submit">
                    {t('form.save')}
                </Button>
            </div>
        </div>
    ) : null;
}
