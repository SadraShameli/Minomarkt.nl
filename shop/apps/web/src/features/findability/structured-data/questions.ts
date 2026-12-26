import type { FAQPageLeaf } from 'schema-dts';

interface AnsweredQuestion {
    readonly answer: string;
    readonly question: string;
}

export function questionsNode(
    questions: readonly AnsweredQuestion[],
): FAQPageLeaf | null {
    return questions.length === 0
        ? null
        : {
              '@type': 'FAQPage',
              mainEntity: questions.map(({ answer, question }) => ({
                  '@type': 'Question',
                  acceptedAnswer: { '@type': 'Answer', text: answer.trim() },
                  name: question,
              })),
          };
}
