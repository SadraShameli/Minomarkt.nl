<?php

declare(strict_types=1);

namespace App\Pages;

use App\Shop\ShopFacts;

final readonly class CateringSteps
{
    private const string SENTENCE_END = '/(?<=[.!?])\s+/u';

    /**
     * @param list<CateringStep> $items
     */
    private function __construct(
        public string $text,
        public array $items,
    ) {
    }

    public static function of(PageForm $form): self
    {
        $sentences = preg_split(self::SENTENCE_END, trim($form->text)) ?: [];
        if (count($sentences) !== 3) {
            return new self($form->text, []);
        }

        return new self($sentences[2], [
            new CateringStep($sentences[0], Drawing::Phone),
            new CateringStep($sentences[1], Drawing::Chat),
            new CateringStep(
                sprintf(__('Je haalt je bestelling op bij %1$s, %2$s in %3$s.', 'minomarkt'), ShopFacts::name(), ShopFacts::street(), ShopFacts::city()),
                Drawing::Bag,
            ),
        ]);
    }
}
