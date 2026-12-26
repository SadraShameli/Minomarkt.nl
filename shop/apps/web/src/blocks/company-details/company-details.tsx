import * as z from 'zod';

import {
    ContactDetails,
    ContactPart,
} from '~/components/page/contact-details';
import { readSettings } from '~/server/shop';
import { actionsOf } from '~/views/parts/actions';
import { LinkValue, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { BlockProps } from '~/views/types';

const Values = z.object({ button: LinkValue, text: Words, title: Words });

const PARTS = [
    ContactPart.Address,
    ContactPart.Phone,
    ContactPart.Email,
    ContactPart.Registration,
] as const;

export async function CompanyDetails({ block }: BlockProps) {
    const settings = answerOrNull(await readSettings());
    const { button, text, title } = Values.parse(block);

    return (
        <Section actions={actionsOf([button])} text={text} title={title}>
            {settings && (
                <ContactDetails company={settings.company} parts={PARTS} />
            )}
        </Section>
    );
}
