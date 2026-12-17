<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\Product\DepositMode;

final readonly class ShoppingOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function isShoppingEnabled(): bool
    {
        return !empty($this->data['is_shopping_enabled']);
    }

    public function showsPickupNote(): bool
    {
        return !empty($this->data['show_pickup_note']);
    }

    public function depositMode(): DepositMode
    {
        return DepositMode::tryFrom((string) ($this->data['deposit_mode'] ?? '')) ?? DepositMode::Off;
    }
}
