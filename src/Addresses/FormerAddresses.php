<?php

declare(strict_types=1);

namespace App\Addresses;

enum FormerAddresses: string
{
    case Categories = 'mino_former_category_addresses';
    case Pages = 'mino_former_page_addresses';

    public function idOf(string $address): int
    {
        return $this->all()[mb_strtolower($address)] ?? 0;
    }

    public function isUsed(): bool
    {
        return $this->all() !== [];
    }

    public function remember(string $former, string $current, int $id): void
    {
        $addresses = $this->all();
        $addresses[mb_strtolower($former)] = $id;
        unset($addresses[mb_strtolower($current)]);
        $this->save($addresses);
    }

    public function release(string $address): void
    {
        $address = mb_strtolower($address);
        $addresses = $this->all();
        if (isset($addresses[$address])) {
            unset($addresses[$address]);
            $this->save($addresses);
        }
    }

    public function prepare(): void
    {
        add_option($this->value, [], '', true);
    }

    /**
     * @param array<string, int> $addresses
     */
    private function save(array $addresses): void
    {
        update_option($this->value, $addresses, true);
    }

    /**
     * @return array<string, int>
     */
    private function all(): array
    {
        $saved = get_option($this->value, []);
        $addresses = [];
        foreach (is_array($saved) ? $saved : [] as $address => $id) {
            $addresses[(string) $address] = (int) $id;
        }

        return $addresses;
    }
}
