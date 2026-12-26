import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { Container, Heading, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useStaffList } from '../components/staff/read-staff.ts';
import { StaffState } from '../components/staff/staff-table.tsx';
import { momentText } from '../lib/moment-text.ts';

interface StaffMemberWidgetProps {
    readonly data: { readonly id: string };
}

export default function StaffMemberWidget({
    data: { id: userId },
}: StaffMemberWidgetProps) {
    const { t } = useTranslation('settings');
    const { data: staff } = useStaffList();
    const member = staff?.find((one) => one.userId === userId);
    if (member === undefined) {
        return null;
    }
    const facts = [
        ['role', t(`staff.roles.${member.role}`)],
        ['telegram', member.telegramNumbers.join(', ') || t('versions.empty')],
        [
            'lastSignIn',
            member.lastSignInAt === null
                ? t('staff.never')
                : momentText(member.lastSignInAt),
        ],
    ] as const;
    return (
        <Container className="flex flex-col gap-y-4">
            <div className="flex items-center justify-between">
                <Heading level="h2">{t('staff.title')}</Heading>
                <StaffState member={member} />
            </div>
            <dl className="grid grid-cols-2 gap-2">
                {facts.map(([name, value]) => (
                    <div className="contents" key={name}>
                        <Text asChild size="small" weight="plus">
                            <dt>{t(`staff.columns.${name}`)}</dt>
                        </Text>
                        <Text asChild size="small">
                            <dd>{value}</dd>
                        </Text>
                    </div>
                ))}
            </dl>
            <Text size="small">
                <Link className="underline" to="/settings/medewerkers">
                    {t('staff.openPage')}
                </Link>
            </Text>
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'staff-member',
    zone: 'user.details',
});
