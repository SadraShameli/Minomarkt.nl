<?php

declare(strict_types=1);

namespace App\Order;

use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

enum PaymentOutcome: string
{
    case Paid = 'paid';
    case Pending = 'pending';
    case Failed = 'failed';
    case Cancelled = 'cancelled';
    case Refunded = 'refunded';

    public static function fromOrder(\WC_Order $order): self
    {
        return match (true) {
            $order->is_paid() => self::Paid,
            $order->has_status(WcOrderStatus::FAILED) => self::Failed,
            $order->has_status(WcOrderStatus::CANCELLED) => self::Cancelled,
            $order->has_status(WcOrderStatus::REFUNDED) => self::Refunded,
            default => self::Pending,
        };
    }

    public function firesConversionHooks(): bool
    {
        return match ($this) {
            self::Paid, self::Pending => true,
            self::Failed, self::Cancelled, self::Refunded => false,
        };
    }

    public function offersReorder(): bool
    {
        return match ($this) {
            self::Failed, self::Cancelled, self::Refunded => true,
            self::Paid, self::Pending => false,
        };
    }

    public function title(): string
    {
        return match ($this) {
            self::Paid => __('Bestelling geplaatst!', 'minomarkt'),
            self::Pending => __('We wachten op je betaling', 'minomarkt'),
            self::Failed => __('Betaling niet gelukt', 'minomarkt'),
            self::Cancelled => __('Bestelling geannuleerd', 'minomarkt'),
            self::Refunded => __('Bestelling terugbetaald', 'minomarkt'),
        };
    }

    public function message(bool $hasEmail): string
    {
        return match ($this) {
            self::Paid => $hasEmail
                ? __('We hebben je bestelling ontvangen en gaan ermee aan de slag. Je ontvangt een bevestiging per e-mail.', 'minomarkt')
                : __('We hebben je bestelling ontvangen en gaan ermee aan de slag. Bewaar deze pagina met je bestelnummer en afhaalmoment.', 'minomarkt'),
            self::Pending => $hasEmail
                ? __('Zodra je betaling binnen is, sturen we een bevestiging per e-mail. Dit duurt meestal minder dan een minuut.', 'minomarkt')
                : __('Zodra je betaling binnen is, bevestigen we je bestelling op deze pagina. Vernieuw de pagina om de betaalstatus te bekijken.', 'minomarkt'),
            self::Failed => __('Je bestelling is nog niet betaald en wordt niet klaargemaakt.', 'minomarkt'),
            self::Cancelled => __('Deze bestelling wordt niet klaargemaakt. Je kunt dezelfde bestelling met één klik opnieuw plaatsen.', 'minomarkt'),
            self::Refunded => __('Het bedrag van deze bestelling is terugbetaald.', 'minomarkt'),
        };
    }

    public function iconName(): string
    {
        return match ($this) {
            self::Paid => 'check',
            self::Pending => 'clock',
            self::Failed, self::Refunded => 'info',
            self::Cancelled => 'cross',
        };
    }
}
