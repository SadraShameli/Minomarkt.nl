<?php

declare(strict_types=1);

namespace App\Schema;

final class FaqSchema
{
    /**
     * @param array<array{question: string, answer: string}> $items
     *
     * @return array<string, mixed>
     */
    public static function build(array $items): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => array_map(static function (array $item): array {
                return [
                    '@type' => 'Question',
                    'name' => $item['question'],
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => $item['answer'],
                    ],
                ];
            }, array_values($items)),
        ];
    }
}
