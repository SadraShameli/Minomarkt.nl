<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

enum ReceiptLayout: string
{
    case Thermal = 'thermal';
    case A4 = 'a4';

    public function template(): string
    {
        return 'admin/receipts/' . $this->value . '.twig';
    }

    public function stylesheet(): string
    {
        return match ($this) {
            self::Thermal => 'assets/styles/receipt-thermal.scss',
            self::A4 => 'assets/styles/receipt.scss',
        };
    }

    public function filenameSuffix(): string
    {
        return match ($this) {
            self::Thermal => '80mm',
            self::A4 => 'a4',
        };
    }

    public static function fromValue(string $value): self
    {
        return self::tryFrom($value) ?? self::Thermal;
    }
}
