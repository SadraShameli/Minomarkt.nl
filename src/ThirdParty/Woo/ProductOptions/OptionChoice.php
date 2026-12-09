<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionChoice
{
    public function __construct(public string $group, public string $slug)
    {
        if ($group === '' || $slug === '') {
            throw new OptionInventoryRejected();
        }
    }

    public function identity(): string
    {
        return $this->group . '|' . $this->slug;
    }
}
