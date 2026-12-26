import type { ReactNode } from 'react';

import { Card, CardContent, CardTitle } from '~/components/ui/card';

export function OrderSlot({
    children,
    title,
}: {
    readonly children: ReactNode;
    readonly title: string;
}) {
    return (
        <Card
            className="has-[>[data-slot=card-content]:empty]:hidden"
            size="sm"
        >
            <CardTitle>
                <h2>{title}</h2>
            </CardTitle>
            <CardContent>{children}</CardContent>
        </Card>
    );
}
