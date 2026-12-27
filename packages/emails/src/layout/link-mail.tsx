import type { ReactNode } from 'react';

import type { ShopDetails } from '../define.ts';
import { Action, Greeting, Paragraph, SmallPrint } from './blocks.tsx';
import { Mail } from './layout.tsx';

export const NOT_ASKED =
    'Heb je dit niet aangevraagd? Dan hoef je niets te doen.';

interface LinkMailProps {
    button: string;
    children?: ReactNode;
    closing?: ReactNode;
    firstName?: string;
    href: string;
    shop: ShopDetails;
    smallPrint?: ReactNode;
    text: string;
    title: string;
}

export function LinkMail({
    button,
    children,
    closing,
    firstName,
    href,
    shop,
    smallPrint,
    text,
    title,
}: LinkMailProps) {
    return (
        <Mail preview={text} shop={shop} title={title}>
            {firstName !== undefined && <Greeting name={firstName} />}
            <Paragraph>{text}</Paragraph>
            {children}
            <Action href={href}>{button}</Action>
            {closing}
            {smallPrint && <SmallPrint>{smallPrint}</SmallPrint>}
        </Mail>
    );
}
