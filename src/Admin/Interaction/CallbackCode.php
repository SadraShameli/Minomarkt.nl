<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

interface CallbackCode extends \UnitEnum
{
    public function code(): string;

    public static function fromCode(string $code): ?self;
}
