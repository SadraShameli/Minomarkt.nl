import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { Alert } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useStaff } from '../components/access/use-staff.ts';

export default function SecondStepReason() {
    const { person } = useStaff();
    const { t } = useTranslation('access');
    return person === null || person.secondStepDone ? null : (
        <Alert variant="info">{t('secondStep.reason')}</Alert>
    );
}

export const config = defineWidgetConfig({
    id: 'second-step-reason',
    zone: 'profile.details',
});
