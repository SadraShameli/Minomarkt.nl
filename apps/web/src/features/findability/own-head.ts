import type { TopicView } from '~/server/content/articles';

export function hasOwnHead({
    isOutOfGoogle,
    searchDescription,
    searchTitle,
}: Omit<TopicView, 'address' | 'id' | 'name'>): boolean {
    return (
        isOutOfGoogle ||
        searchDescription.trim() !== '' ||
        searchTitle.trim() !== ''
    );
}
