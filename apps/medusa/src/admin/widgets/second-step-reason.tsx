import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { Alert } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useStaff } from '~/admin/components/access/use-staff';

const NO_SWITCHING_OFF = 'button.bg-ui-button-danger{display:none}';

export default function SecondStepReason() {
    const { person } = useStaff();
    const { t } = useTranslation('access');
    if (person === null) {
        return null;
    }
    return person.secondStepDone ? (
        <style>{NO_SWITCHING_OFF}</style>
    ) : (
        <Alert variant="info">{t('secondStep.reason')}</Alert>
    );
}

export const config = defineWidgetConfig({
    id: 'second-step-reason',
    zone: 'profile.details',
});
