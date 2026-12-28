'use client';

import { useEffect } from 'react';

import { recordWhenAllowed, stopBeforePrivatePage } from './recording';
import { connectRecorder } from './start-recording';

export function RecorderPlace() {
    useEffect(() => {
        connectRecorder({ recordWhenAllowed, stopBeforePrivatePage });
    }, []);

    return null;
}
