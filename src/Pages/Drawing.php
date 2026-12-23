<?php

declare(strict_types=1);

namespace App\Pages;

enum Drawing: string
{
    case Bag = 'drawings/bag';
    case Birthday = 'drawings/birthday';
    case Burger = 'drawings/burger';
    case Butcher = 'drawings/butcher';
    case Calendar = 'drawings/calendar';
    case Chat = 'drawings/chat';
    case Clock = 'drawings/clock';
    case Cloche = 'drawings/cloche';
    case Coin = 'account/coin';
    case Coins = 'drawings/coins';
    case Dinner = 'drawings/dinner';
    case Envelope = 'account/envelope';
    case FilledBag = 'drawings/filled-bag';
    case Gathering = 'drawings/gathering';
    case Grill = 'drawings/grill';
    case Groceries = 'drawings/groceries';
    case Headset = 'drawings/headset';
    case Lock = 'drawings/lock';
    case MenuScreen = 'drawings/menu-screen';
    case Parcel = 'drawings/parcel';
    case Phone = 'drawings/phone';
    case Pizza = 'drawings/pizza';
    case Review = 'drawings/review';
    case ReviewDone = 'drawings/review-done';
    case ReviewFailed = 'drawings/review-failed';
    case Route = 'drawings/route';
    case Takeaway = 'drawings/takeaway';
    case Wheat = 'drawings/wheat';
    case Wrap = 'drawings/wrap';

    public static function forReview(string $quote): self
    {
        return match (true) {
            mb_stripos($quote, 'burger') !== false => self::Burger,
            mb_stripos($quote, 'vlees') !== false => self::Butcher,
            default => self::Wrap,
        };
    }

    public static function forBenefit(string $benefit): ?self
    {
        return match (true) {
            mb_stripos($benefit, 'servicekosten') !== false => self::Coins,
            mb_stripos($benefit, 'afhaaltijd') !== false => self::Calendar,
            mb_stripos($benefit, 'warm') !== false => self::Cloche,
            mb_stripos($benefit, 'punten') !== false => self::Coin,
            default => null,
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
            self::FilledBag => 'takeaway',
            self::Pizza => 'cut-pizza',
            self::ReviewDone, self::ReviewFailed => 'review',
            default => basename($this->value),
        };
    }
}
