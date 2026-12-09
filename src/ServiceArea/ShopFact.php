<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\Core\Config\OptionsRepository;
use App\Helpers\OpeningHours;

final readonly class ShopFact
{
    public function __construct(
        public string $label,
        public string $value,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function practical(): array
    {
        $facts = [new self(__('Adres', 'minomarkt'), ShopFacts::location())];

        $phone = OptionsRepository::instance()->restaurant()->phone();
        if ($phone !== '') {
            $facts[] = new self(__('Telefoon', 'minomarkt'), $phone);
        }

        $hours = OpeningHours::pickupSummary();
        if ($hours !== '') {
            $facts[] = new self(__('Eten afhalen', 'minomarkt'), $hours);
        }

        $facts[] = new self(__('Bestellen', 'minomarkt'), ShopFacts::pickupWindow());

        $payments = ShopFacts::paymentMethods();
        if ($payments !== []) {
            $facts[] = new self(__('Betalen', 'minomarkt'), ShopFacts::list($payments));
        }

        $facts[] = new self(__('Parkeren', 'minomarkt'), ShopFacts::parkingSentence());

        $delivery = ShopFacts::deliverySentence();
        $facts[] = new self(__('Bezorgen', 'minomarkt'), ShopFacts::pickupOnlySentence() . ($delivery === null ? '' : ' ' . $delivery));

        return $facts;
    }

    /**
     * @return array{label: string, value: string}
     */
    public function toContext(): array
    {
        return ['label' => $this->label, 'value' => $this->value];
    }
}
