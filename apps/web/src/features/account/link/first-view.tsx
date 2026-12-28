'use client';

import { type ReactNode, useState } from 'react';

export function FirstView({ children }: { readonly children: ReactNode }) {
    const [view] = useState(children);

    return view;
}
