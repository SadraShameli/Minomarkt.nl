<?php

declare(strict_types=1);

namespace App\Pages;

enum Drawing: string
{
    case Bag = 'drawings/bag';
    case Birthday = 'drawings/birthday';
    case Burger = 'drawings/burger';
    case Butcher = 'drawings/butcher';
    case Chat = 'drawings/chat';
    case Clock = 'drawings/clock';
    case Dinner = 'drawings/dinner';
    case Envelope = 'account/envelope';
    case Gathering = 'drawings/gathering';
    case Grill = 'drawings/grill';
    case Groceries = 'drawings/groceries';
    case Headset = 'drawings/headset';
    case Parcel = 'drawings/parcel';
    case Phone = 'drawings/phone';
    case Pizza = 'drawings/pizza';
    case Route = 'drawings/route';
    case Wrap = 'drawings/wrap';

    public static function forReview(string $quote): self
    {
        return match (true) {
            mb_stripos($quote, 'burger') !== false => self::Burger,
            mb_stripos($quote, 'vlees') !== false => self::Butcher,
            default => self::Wrap,
        };
    }

    public static function forIcon(string $icon): ?self
    {
        return match ($icon) {
            'briefcase' => self::Gathering,
            'cart' => self::Groceries,
            'clock' => self::Grill,
            'leaf' => self::Butcher,
            'star' => self::Birthday,
            'truck' => self::Parcel,
            'user' => self::Dinner,
            default => null,
        };
    }

    public function motion(): string
    {
        return match ($this) {
            self::Burger => 'stacked-burger',
            self::Pizza => 'cut-pizza',
            default => basename($this->value),
        };
    }
}
