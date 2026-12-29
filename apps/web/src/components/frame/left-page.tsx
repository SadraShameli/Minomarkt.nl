'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { type ReactNode, useState } from 'react';

export function LeftPage({ children }: { readonly children: ReactNode }) {
    const openSegment = useSelectedLayoutSegment();
    const [ownSegment] = useState(openSegment);

    return openSegment === ownSegment && children;
}
