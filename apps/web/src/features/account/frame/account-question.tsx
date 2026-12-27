'use client';

import { createContext, type ReactNode, useContext } from 'react';

const Question = createContext<ReactNode>(null);

export function AccountQuestion({
    children,
    question,
}: {
    readonly children: ReactNode;
    readonly question: ReactNode;
}) {
    return <Question value={question}>{children}</Question>;
}

export function AccountQuestionPlace() {
    return useContext(Question);
}
