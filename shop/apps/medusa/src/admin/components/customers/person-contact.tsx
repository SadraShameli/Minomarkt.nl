import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { PersonPage } from '../../lib/customers/api.ts';
import { Line, PersonBlock, Row } from './block.tsx';

interface PersonContactProps {
    readonly children?: (person: PersonPage['person']) => ReactNode;
    readonly person: string;
}

export function PersonContact({ children, person: id }: PersonContactProps) {
    const { t } = useTranslation('customers');
    return (
        <PersonBlock person={id} title={t('people.contact')}>
            {({ person }) => {
                const { email, firstName, lastName, phone } = person.contact;
                return (
                    <>
                        <dl className="divide-y">
                            <Row label={t('people.name')}>
                                {[firstName, lastName]
                                    .filter(Boolean)
                                    .join(' ') || t('people.noName')}
                            </Row>
                            <Row label={t('people.email')}>
                                {email ?? t('people.notGiven')}
                            </Row>
                            <Row label={t('people.phone')}>
                                {phone || t('people.notGiven')}
                            </Row>
                        </dl>
                        {person.sameEmailAsAnother && (
                            <Line>{t('people.alsoAccount')}</Line>
                        )}
                        {children?.(person)}
                    </>
                );
            }}
        </PersonBlock>
    );
}
