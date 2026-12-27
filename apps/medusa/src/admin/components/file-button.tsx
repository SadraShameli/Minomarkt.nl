import { Button } from '@medusajs/ui';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { type ReactNode, useState } from 'react';

import { pagePerson } from '~/admin/components/access/page-person';
import { useWarning } from '~/admin/components/access/use-warning';
import { saveFile } from '~/admin/lib/save-file';

interface FileButtonProps {
    readonly address: `/admin/shop/${string}`;
    readonly children: ReactNode;
    readonly name: string;
}

export function FileButton({ address, children, name }: FileButtonProps) {
    const [isBusy, setIsBusy] = useState(false);
    const warn = useWarning();

    async function download(): Promise<void> {
        setIsBusy(true);
        try {
            const response = await pagePerson.ask(address);
            if (response.ok) {
                await saveFile(response, name);
                return;
            }
            const refusal: unknown = await response.json().catch(() => null);
            warn(ShopProblem.safeParse(refusal).data ?? null, false);
        } catch {
            warn(null, true);
        } finally {
            setIsBusy(false);
        }
    }

    return (
        <Button
            isLoading={isBusy}
            onClick={() => void download()}
            size="small"
            type="button"
            variant="secondary"
        >
            {children}
        </Button>
    );
}
