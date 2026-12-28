import { algoliasearch } from 'algoliasearch';
import { expect, it } from 'vitest';

import { writeCompounds } from '~/workflows/search/compounds';

type Options = NonNullable<Parameters<typeof algoliasearch>[2]>;
type Requester = NonNullable<Options['requester']>;
type Request = Parameters<Requester['send']>[0];

const SAME = {
    objectID: 'mino-kipshoarma',
    word: 'kipshoarma',
    decomposition: ['kip', 'shoarma'],
};

function pretendAlgolia(sent: Request[]) {
    return algoliasearch('invented', 'invented', {
        requester: {
            send: async (request) => {
                sent.push(request);
                const isQuestion = request.url.includes('/search');
                return {
                    content: JSON.stringify(
                        isQuestion
                            ? { hits: [SAME], nbPages: 1 }
                            : { taskID: 1, updatedAt: '2027-01-09T12:00:00Z' },
                    ),
                    isTimedOut: false,
                    status: 200,
                };
            },
        },
    });
}

it('asks for every word, and sends only what is new', async () => {
    const sent: Request[] = [];
    await writeCompounds(pretendAlgolia(sent), [
        { word: SAME.word, decomposition: SAME.decomposition },
        { word: 'kipburger', decomposition: ['kip', 'burger'] },
    ]);
    const [question, change] = sent;
    expect(sent).toHaveLength(2);
    expect(question?.url).toContain('/1/dictionaries/compounds/search');
    expect(JSON.parse(String(question?.data))).toMatchObject({ query: '' });
    expect(change?.url).toContain('/1/dictionaries/compounds/batch');
    expect(String(change?.data)).toContain('mino-kipburger');
    expect(String(change?.data)).not.toContain(SAME.objectID);
});
