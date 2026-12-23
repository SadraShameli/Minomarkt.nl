<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Core\Content\PostType;

final readonly class TestCustomer
{
    private const string FALLBACK_PHONE = '06 12345678';

    /**
     * @param array<string, string> $billing
     */
    private function __construct(
        public \WP_User $user,
        public ?\WC_Order $order,
        public array $billing,
    ) {
    }

    public static function forEmail(string $email): ?self
    {
        $user = get_user_by('email', $email);
        if (!$user instanceof \WP_User) {
            return null;
        }

        $orders = wc_get_orders(['customer_id' => $user->ID, 'type' => PostType::Order->value, 'limit' => 1, 'orderby' => 'date', 'order' => 'DESC']);
        $order = is_array($orders) && ($orders[0] ?? null) instanceof \WC_Order ? $orders[0] : null;

        $billing = $order !== null ? array_map(strval(...), $order->get_address('billing')) : [];
        $billing['first_name'] = ($billing['first_name'] ?? '') ?: ($user->first_name ?: $user->display_name);
        $billing['last_name'] = ($billing['last_name'] ?? '') ?: $user->last_name;
        $billing['phone'] = ($billing['phone'] ?? '') ?: self::FALLBACK_PHONE;
        $billing['email'] = $user->user_email;

        return new self($user, $order, $billing);
    }

    public function fullName(): string
    {
        return trim($this->billing['first_name'] . ' ' . $this->billing['last_name']);
    }
}
