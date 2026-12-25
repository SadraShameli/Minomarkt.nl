<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\ThirdParty\Woo\ProductOptions\ChosenValue;
use App\ThirdParty\Woo\ProductOptions\ResolvedOption;
use App\ThirdParty\Woo\ProductOptions\ResolvedOptionGroup;

final readonly class MenuExtra
{
    private function __construct(
        public string $group,
        public string $name,
        public string $costHtml = '',
    ) {
    }

    public static function free(string $group, string $name): self
    {
        return new self($group, $name);
    }

    /**
     * @return list<self>
     */
    public static function paidIn(ResolvedOptionGroup $group): array
    {
        $paid = array_filter($group->options, static fn (ResolvedOption $option): bool => $option->available && $option->priceDelta > 0);

        return array_values(array_map(
            static fn (ResolvedOption $option): self => new self($group->label, $option->label, (new ChosenValue($option->label, $option->priceDelta))->deltaHtml),
            $paid,
        ));
    }

    public function isFor(string $group, string $name): bool
    {
        return $this->group === $group && $this->name === $name;
    }

    public function equals(self $other): bool
    {
        return $this->isFor($other->group, $other->name) && $this->costHtml === $other->costHtml;
    }
}
