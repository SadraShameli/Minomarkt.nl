<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

interface LayoutField extends \BackedEnum
{
    public function kind(): LayoutFieldKind;

    public function label(): string;

    public function defaultValue(): string|bool;
}
