<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

final class AccountRegistry
{
    /** @var array<int, AccountSectionInterface> */
    private array $sections = [];

    public function register(AccountSectionInterface $section): void
    {
        $this->sections[] = $section;
    }

    /**
     * @return array<int, AccountSectionInterface>
     */
    public function all(): array
    {
        $sorted = $this->sections;
        usort($sorted, static fn (AccountSectionInterface $a, AccountSectionInterface $b): int => $a->priority() <=> $b->priority());

        return $sorted;
    }

    public function find(string $slug): ?AccountSectionInterface
    {
        foreach ($this->sections as $section) {
            if ($section->slug() === $slug) {
                return $section;
            }
        }

        return null;
    }
}
