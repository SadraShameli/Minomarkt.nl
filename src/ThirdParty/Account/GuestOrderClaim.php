<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Feedback\FormReply;
use App\Helpers\Toast;
use App\Order\Order;
use App\Order\OrderHook;
use App\ThirdParty\Loyalty\PendingPoints;

final class GuestOrderClaim implements Bootable
{
    public const ACTION = 'mino_claim_guest_orders';

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'handle'], 5);
    }

    /**
     * @return array<int, \WC_Order>
     */
    public static function pendingFor(int $userId): array
    {
        $user = get_userdata($userId);
        if (!$user instanceof \WP_User || $user->user_email === '') {
            return [];
        }

        $orders = wc_get_orders([
            'billing_email' => $user->user_email,
            'customer_id' => 0,
            'limit' => -1,
        ]);

        if (!is_array($orders)) {
            return [];
        }

        $pending = [];
        foreach ($orders as $order) {
            if ($order instanceof \WC_Order && Order::from($order)->isAccountLinkPending()) {
                $pending[] = $order;
            }
        }

        return $pending;
    }

    public function handle(): void
    {
        if (!AccountFormGuard::isPosted(self::ACTION) || !AccountFormGuard::admits(self::ACTION, MagicLinkReturn::Dashboard)) {
            return;
        }

        $userId = get_current_user_id();
        $claimed = 0;
        $earned = 0;
        $pending = 0;
        foreach (self::pendingFor($userId) as $order) {
            $order->set_customer_id($userId);
            $order->save();
            Order::from($order)->clearAccountLinkPending();
            do_action(OrderHook::GUEST_CLAIMED->value, $order->get_id(), $order);
            $claimed++;
            $earned += PendingPoints::earnedFor($order);
            $pending += PendingPoints::forOrder($order);
        }

        $url = trailingslashit((string) wc_get_page_permalink('myaccount'));
        $toast = $claimed > 0 ? Toast::success(self::claimMessage($claimed, $earned, $pending)) : null;
        if (FormReply::isAwaited()) {
            FormReply::sent('', $url, $toast)->send();
        }
        if ($toast !== null) {
            AccountFlashNotice::keep($userId, $toast);
        }
        wp_safe_redirect($url, 303);
        exit;
    }

    private static function claimMessage(int $claimed, int $earned, int $pending): string
    {
        $parts = [
            sprintf(_n('%d eerdere bestelling is aan je account toegevoegd.', '%d eerdere bestellingen zijn aan je account toegevoegd.', $claimed, 'minomarkt'), $claimed),
        ];

        if ($earned > 0) {
            $parts[] = sprintf(_n('Je hebt %d Mino Punt ontvangen.', 'Je hebt %d Mino Punten ontvangen.', $earned, 'minomarkt'), $earned);
        }

        if ($pending > 0) {
            $parts[] = sprintf(_n('Nog %d Mino Punt wordt bijgeschreven na afhalen.', 'Nog %d Mino Punten worden bijgeschreven na afhalen.', $pending, 'minomarkt'), $pending);
        }

        return implode(' ', $parts);
    }
}
