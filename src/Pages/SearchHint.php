<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class SearchHint
{
    private function __construct(
        public string $word,
        public SearchDrawing $drawing,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        return [
            new self(__('pizza', 'minomarkt'), SearchDrawing::Pizza),
            new self(__('kapsalon', 'minomarkt'), SearchDrawing::Kapsalon),
            new self(__('burger', 'minomarkt'), SearchDrawing::Burger),
            new self(__('Turkse pizza', 'minomarkt'), SearchDrawing::TurkishPizza),
            new self(__('salade', 'minomarkt'), SearchDrawing::Salad),
            new self(__('baklava', 'minomarkt'), SearchDrawing::Baklava),
            new self(__('broodje', 'minomarkt'), SearchDrawing::Wrap),
        ];
    }
}
