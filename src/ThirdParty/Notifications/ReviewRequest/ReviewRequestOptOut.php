<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

use App\Core\Bootable;
use App\Customer\EmailOptOutList;
use Timber\Timber;

final class ReviewRequestOptOut implements Bootable
{
    public const QUERY_ARG = 'mino_review_optout';

    public const KEY_ARG = 'key';

    public static function urlFor(\WC_Order $order): string
    {
        return add_query_arg(
            [
                self::QUERY_ARG => $order->get_id(),
                self::KEY_ARG => $order->get_order_key(),
            ],
            home_url('/'),
        );
    }

    public static function isRequested(): bool
    {
        return isset($_REQUEST[self::QUERY_ARG]) && !is_admin();
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'maybeHandle'], 1);
    }

    public function maybeHandle(): void
    {
        if (!self::isRequested()) {
            return;
        }

        nocache_headers();
        do_action('litespeed_control_set_nocache', 'mino review opt-out');
        header('Referrer-Policy: no-referrer');
        header('X-Robots-Tag: noindex, nofollow');

        $order = $this->resolveOrder();
        $isPost = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'POST';

        $state = match (true) {
            $order === null => ReviewOptOutState::Failed,
            !$isPost => ReviewOptOutState::Confirm,
            default => $this->optOut($order) ? ReviewOptOutState::Done : ReviewOptOutState::Failed,
        };

        $title = static fn (): string => $state->documentTitle();
        add_filter('smartcrawl_get_meta_title', $title, 20);
        add_filter('document_title_parts', static fn (array $parts): array => [...$parts, 'title' => $title()], 20);

        $context = Timber::context();
        $context['optOut'] = ReviewOptOutPage::build($state, $isPost, $order instanceof \WC_Order ? self::urlFor($order) : '');

        Timber::render('review-optout.twig', $context);
        exit;
    }

    private function resolveOrder(): ?\WC_Order
    {
        $rawId = $_REQUEST[self::QUERY_ARG] ?? '';
        $orderId = is_string($rawId) ? absint(wp_unslash($rawId)) : 0;
        $rawKey = $_REQUEST[self::KEY_ARG] ?? '';
        $cleanKey = is_string($rawKey) ? wc_clean(wp_unslash($rawKey)) : '';
        $orderKey = is_string($cleanKey) ? $cleanKey : '';

        $order = $orderId > 0 ? wc_get_order($orderId) : false;
        if (!$order instanceof \WC_Order || $orderKey === '' || !hash_equals((string) $order->get_order_key(), $orderKey)) {
            return null;
        }

        return (string) $order->get_billing_email() === '' ? null : $order;
    }

    private function optOut(\WC_Order $order): bool
    {
        $email = (string) $order->get_billing_email();

        try {
            if (!EmailOptOutList::contains($email)) {
                EmailOptOutList::add($email);
                $order->add_order_note(__('Klant heeft zich afgemeld voor beoordelingsverzoeken.', 'minomarkt'));
            }
        } catch (\RuntimeException $exception) {
            error_log(sprintf('[Mino review opt-out] order=%d: %s', $order->get_id(), $exception->getMessage()));
            return false;
        }

        return true;
    }
}
