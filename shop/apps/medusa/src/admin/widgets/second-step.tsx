import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useStaff } from '../components/access/use-staff.ts';

const PROFILE = '/settings/profile';

export default function SecondStep() {
    const { isFetching, person, refetch } = useStaff();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const isMissing = person !== null && !person.secondStepDone;

    useEffect(() => {
        if (isMissing) {
            void refetch();
        }
    }, [isMissing, pathname, refetch]);

    useEffect(() => {
        if (isMissing && !isFetching && !pathname.startsWith(PROFILE)) {
            void navigate(PROFILE, { replace: true });
        }
    }, [isFetching, isMissing, navigate, pathname]);

    return null;
}

export const config = defineWidgetConfig({
    id: 'second-step',
    zone: 'topbar',
});
