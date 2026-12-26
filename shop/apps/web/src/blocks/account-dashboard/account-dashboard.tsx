import * as z from 'zod';

import { AccountDashboard as Dashboard } from '~/features/account/account-dashboard';
import { Words } from '~/views/parts/block-values';
import type { BlockProps } from '~/views/types';

const Values = z.object({ heading: Words, intro: Words });

export function AccountDashboard({ block, searchParams }: BlockProps) {
    return <Dashboard {...Values.parse(block)} searchParams={searchParams} />;
}
