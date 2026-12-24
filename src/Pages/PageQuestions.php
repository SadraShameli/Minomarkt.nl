<?php

declare(strict_types=1);

namespace App\Pages;

use App\Schema\FaqSchema;
use App\ThirdParty\ACF\Faq\FaqQuestions;

final readonly class PageQuestions
{
    public const string PHOTO = 'image';

    /**
     * @param list<array{question: string, answer: string}> $items
     * @param array<string, mixed> $schema
     */
    private function __construct(
        public string $title,
        public string $text,
        public ?PageAction $action,
        public array $items,
        public array $schema,
    ) {
    }

    public static function of(?PageBlock $block): ?self
    {
        $items = $block !== null ? self::items($block) : [];

        return $block === null || $items === [] ? null : new self(
            $block->text('title'),
            $block->text('description'),
            PageAction::fromFields($block),
            $items,
            FaqSchema::build($items),
        );
    }

    /**
     * @return list<array{question: string, answer: string}>
     */
    private static function items(PageBlock $block): array
    {
        if ($block->isOn('use_faqs')) {
            return FaqQuestions::fromPosts($block->isOn('manual_selection') ? $block->values('selected_faqs') : [], $block->values('faq_categories'));
        }

        return array_map(
            static fn (PageRow $row): array => ['question' => $row->text('question'), 'answer' => $row->html('answer')],
            $block->rows('items'),
        );
    }
}
