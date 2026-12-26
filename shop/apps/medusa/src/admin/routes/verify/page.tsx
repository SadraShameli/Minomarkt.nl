import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { useConfirmedAction } from '../../components/access/use-confirmed-action.tsx';

export default function ConfirmEmailPage() {
    const [isConfirmed, setIsConfirmed] = useState(false);
    const [question] = useSearchParams();
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const code = question.get('code');

    async function confirm(): Promise<void> {
        const done = await run({
            address: '/admin/shop/staff/email/confirm',
            body: { code },
            title: t('staff.confirmEmail.title'),
        });
        setIsConfirmed(done.isDone);
    }

    function textOf(): string {
        if (code === null) {
            return t('staff.confirmEmail.missing');
        }
        return t(
            isConfirmed
                ? 'staff.confirmEmail.done'
                : 'staff.confirmEmail.explanation',
        );
    }

    return (
        <Container className="flex flex-col items-start gap-y-4">
            <Heading>{t('staff.confirmEmail.title')}</Heading>
            <Text role="status">{textOf()}</Text>
            {code !== null && !isConfirmed && (
                <Button
                    isLoading={isRunning}
                    onClick={() => void confirm()}
                    type="button"
                >
                    {t('staff.confirmEmail.button')}
                </Button>
            )}
        </Container>
    );
}
