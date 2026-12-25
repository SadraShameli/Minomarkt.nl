<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

final readonly class MenuFact
{
    /**
     * @param list<MenuExtra> $options
     */
    private function __construct(
        public string $title,
        public array $options,
    ) {
    }

    /**
     * @param array<array-key, mixed> $group
     * @param non-empty-list<MenuDish> $dishes
     */
    public static function of(array $group, array $dishes): self
    {
        $title = is_string($group['title'] ?? null) ? $group['title'] : '';
        $names = is_array($group['options'] ?? null) ? array_filter($group['options'], is_string(...)) : [];

        return new self($title, array_map(
            static fn (string $name): MenuExtra => self::sharedExtra($title, $name, $dishes) ?? MenuExtra::free($title, $name),
            array_values($names),
        ));
    }

    public function names(MenuExtra $extra): bool
    {
        return array_any($this->options, static fn (MenuExtra $option): bool => $option->equals($extra));
    }

    public function isPaid(): bool
    {
        return array_any($this->options, static fn (MenuExtra $option): bool => $option->costHtml !== '');
    }

    /**
     * @param non-empty-list<MenuDish> $dishes
     */
    private static function sharedExtra(string $title, string $name, array $dishes): ?MenuExtra
    {
        $extra = array_find($dishes[0]->extras, static fn (MenuExtra $extra): bool => $extra->isFor($title, $name));

        return $extra !== null && array_all($dishes, static fn (MenuDish $dish): bool => $dish->has($extra)) ? $extra : null;
    }
}
