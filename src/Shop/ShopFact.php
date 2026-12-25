<?php

declare(strict_types=1);

namespace App\Shop;

use App\Helpers\ContactChannels;
use App\Helpers\HtmlText;
use App\Helpers\OpeningHours;
use App\Pages\PageLink;

final readonly class ShopFact
{
    public function __construct(
        public string $label,
        public string $value,
        public ?PageLink $link = null,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function practical(): array
    {
        $facts = [new self(__('Adres', 'minomarkt'), mb_ucfirst(ShopFacts::location()))];

        $channels = ContactChannels::current();
        if ($channels->phone !== '') {
            $facts[] = new self(__('Telefoon', 'minomarkt'), $channels->phone, new PageLink($channels->phone, $channels->phoneUrl));
        }

        $hours = OpeningHours::pickupSummary();
        if ($hours !== '') {
            $facts[] = new self(__('Eten afhalen', 'minomarkt'), mb_ucfirst($hours));
        }

        $facts[] = new self(__('Bestellen', 'minomarkt'), ShopFacts::pickupWindow());

        $payments = ShopFacts::paymentSentence();
        if ($payments !== '') {
            $facts[] = new self(__('Betalen', 'minomarkt'), mb_ucfirst($payments));
        }

        $facts[] = new self(__('Parkeren', 'minomarkt'), ShopFacts::parkingSentence());

        $delivery = ShopFacts::deliverySentence();
        $facts[] = new self(__('Bezorgen', 'minomarkt'), ShopFacts::pickupOnlySentence() . ($delivery === null ? '' : ' ' . $delivery));

        return $facts;
    }

    /**
     * @return array{label: string, value: string, link: PageLink|null}
     */
    public function toContext(): array
    {
        return ['label' => $this->label, 'value' => HtmlText::withWholePlaceNames($this->value), 'link' => $this->link];
    }
}
