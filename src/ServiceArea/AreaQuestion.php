<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\RestaurantOptions;
use App\Helpers\HtmlText;
use App\Helpers\OpeningHours;

final readonly class AreaQuestion
{
    public function __construct(
        public string $question,
        public string $answer,
    ) {
    }

    public static function delivery(string $question): self
    {
        $answer = HtmlText::paragraph(ShopFacts::pickupOnlySentence());

        $delivery = ShopFacts::deliverySentence();
        $url = OptionsRepository::instance()->restaurant()->deliveryUrl();
        if ($delivery !== null && $url !== null) {
            $answer .= HtmlText::paragraph($delivery);
            $answer .= sprintf(
                '<p><a href="%s" target="_blank" rel="noopener noreferrer">%s</a></p>',
                esc_url($url),
                esc_html(sprintf(__('Naar %s', 'minomarkt'), RestaurantOptions::DELIVERY_SERVICE)),
            );
        }

        return new self($question, $answer);
    }

    public static function pickupTime(): self
    {
        $hours = OpeningHours::pickupSummary();
        $answer = ($hours !== '' ? sprintf(__('Eten afhalen kan %s.', 'minomarkt'), $hours) . ' ' : '') . ShopFacts::pickupWindow();

        return new self(__('Wanneer kan ik mijn bestelling ophalen?', 'minomarkt'), HtmlText::paragraph($answer));
    }

    public static function parking(): self
    {
        return new self(
            __('Kan ik parkeren bij het ophalen?', 'minomarkt'),
            HtmlText::paragraph(__('Ja.', 'minomarkt') . ' ' . ShopFacts::parkingSentence()),
        );
    }

    public static function payment(): ?self
    {
        $methods = ShopFacts::paymentMethods();
        if ($methods === []) {
            return null;
        }

        return new self(
            __('Hoe kan ik betalen?', 'minomarkt'),
            HtmlText::paragraph(sprintf(__('Bij het afrekenen kies je uit: %s.', 'minomarkt'), ShopFacts::list($methods))),
        );
    }

    /**
     * @return array{question: string, answer: string}
     */
    public function toAccordionItem(): array
    {
        return ['question' => $this->question, 'answer' => $this->answer];
    }
}
