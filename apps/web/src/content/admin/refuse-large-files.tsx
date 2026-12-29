'use client';

import { toast } from '@payloadcms/ui';
import { type ReactNode, useEffect } from 'react';

import {
    LARGEST_FILE_BYTES,
    TOO_LARGE_FILE,
} from '~/content/utilities/upload-size';

function chosenIn(event: Event): FileList | null | undefined {
    if (event.type === 'drop' && 'dataTransfer' in event) {
        return event.dataTransfer instanceof DataTransfer
            ? event.dataTransfer.files
            : null;
    }
    if (event.type === 'paste' && 'clipboardData' in event) {
        return event.clipboardData instanceof DataTransfer
            ? event.clipboardData.files
            : null;
    }
    return event.target instanceof HTMLInputElement
        ? event.target.files
        : null;
}

function refuse(event: Event): void {
    const large = [...(chosenIn(event) ?? [])].filter(
        ({ size }) => size > LARGEST_FILE_BYTES,
    );
    if (large.length === 0) {
        return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.target instanceof HTMLInputElement) {
        event.target.value = '';
    }
    toast.error(
        `${TOO_LARGE_FILE} ${large.map(({ name }) => name).join(', ')}`,
    );
}

const CHOOSING = ['change', 'drop', 'paste'] as const;

export function RefuseLargeFiles({
    children,
}: {
    readonly children: ReactNode;
}) {
    useEffect(() => {
        for (const type of CHOOSING) {
            document.addEventListener(type, refuse, true);
        }
        return () => {
            for (const type of CHOOSING) {
                document.removeEventListener(type, refuse, true);
            }
        };
    }, []);
    return children;
}
