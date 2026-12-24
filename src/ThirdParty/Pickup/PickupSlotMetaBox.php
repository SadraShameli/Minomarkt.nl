<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Core\Http\PostRequest;
use App\Helpers\PickupSlotBoxContext;
use App\Helpers\TimeRange;
use App\Order\Order;
use Timber\Timber;

final class PickupSlotMetaBox implements Bootable
{
    public const NONCE_FIELD = 'mino_slot_nonce';

    public const FIELD_DATE = 'mino_slot_date';

    public const FIELD_TIME = 'mino_slot_time';

    public const FIELD_FORCE = 'mino_slot_force';

    private const BOX_ID = 'mino-pickup-slot';

    private const NONCE_ACTION = 'mino_pickup_slot';

    private readonly OptionsRepository $options;

    private readonly SlotEngine $engine;

    public function __construct(
        ?SlotEngine $engine = null,
        private readonly SlotRescheduler $rescheduler = new SlotRescheduler(),
        ?OptionsRepository $options = null,
    ) {
        $this->options = $options ?? OptionsRepository::instance();
        $this->engine = $engine ?? new SlotEngine($this->options);
    }

    public static function nonceAction(int $orderId): string
    {
        return self::NONCE_ACTION . '_' . $orderId;
    }

    public function boot(): void
    {
        add_action('add_meta_boxes', [$this, 'register']);
        add_action('woocommerce_process_shop_order_meta', [$this, 'save'], 60);
    }

    public function register(): void
    {
        if (!function_exists('wc_get_page_screen_id')) {
            return;
        }

        $screen = wc_get_page_screen_id('shop-order');
        if ($screen === '') {
            return;
        }

        add_meta_box(
            self::BOX_ID,
            __('Afhaalmoment', 'minomarkt'),
            [$this, 'render'],
            $screen,
            'side',
            'high',
        );
    }

    public function render(\WP_Post|\WC_Order $subject): void
    {
        $order = $subject instanceof \WC_Order ? $subject : wc_get_order($subject->ID);
        if (!$order instanceof \WC_Order) {
            return;
        }

        echo (string) Timber::compile('admin/order/pickup-slot-box.twig', PickupSlotBoxContext::build($order));
    }

    public function save(int $orderId): void
    {
        $nonce = PostRequest::text(self::NONCE_FIELD);
        if ($nonce === '' || wp_verify_nonce($nonce, self::nonceAction($orderId)) === false) {
            return;
        }

        if (!current_user_can('edit_shop_orders')) {
            return;
        }

        $order = Order::find($orderId);
        if ($order === null) {
            return;
        }

        $date = PostRequest::text(self::FIELD_DATE);
        $time = PostRequest::text(self::FIELD_TIME);
        if ($date === '' && $time === '') {
            return;
        }

        $times = PickupSlotBoxContext::timeOptions($order, $this->engine);
        $start = array_key_exists($time, $times) ? $this->parseStart($date, $time) : null;
        if ($start === null) {
            $order->wc()->add_order_note(
                __('Afhaalmoment niet opgeslagen: kies een geldige datum en tijd.', 'minomarkt'),
                0,
                true,
            );

            return;
        }

        $current = $order->slotStart();
        if ($current !== null && $current->getTimestamp() === $start->getTimestamp()) {
            return;
        }

        $end = $start->modify('+' . $this->options->pickup()->slotDurationMinutes() . ' minutes');
        $label = $this->label($start, $end);
        $actor = $this->actor();

        if ($this->isFull($start)) {
            if (!PostRequest::bool(self::FIELD_FORCE)) {
                $order->wc()->add_order_note(
                    sprintf(
                        __('Afhaalmoment niet gewijzigd: %s is vol. Vink "Toch inplannen (vol)" aan om het toch in te plannen.', 'minomarkt'),
                        $label,
                    ),
                    0,
                    true,
                );

                return;
            }

            $order->wc()->add_order_note(
                sprintf(
                    __('Toch ingepland in een vol afhaalmoment: %1$s (door %2$s).', 'minomarkt'),
                    $label,
                    $actor,
                ),
                0,
                true,
            );
        }

        $this->rescheduler->move($order, $start, $end, SlotChangeReason::StaffReschedule, $actor);
    }

    private function parseStart(string $date, string $time): ?\DateTimeImmutable
    {
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d H:i', $date . ' ' . $time, wp_timezone());
        if ($parsed === false || $parsed->format('Y-m-d') !== $date || $parsed->format('H:i') !== $time) {
            return null;
        }

        return $parsed;
    }

    private function isFull(\DateTimeImmutable $start): bool
    {
        return $this->engine->capacityRemaining(
            $start->format('Y-m-d H:i:s'),
            $this->options->pickup()->maxOrdersPerSlot(),
        ) === 0;
    }

    private function label(\DateTimeImmutable $start, \DateTimeImmutable $end): string
    {
        return wp_date('l j F', $start->getTimestamp()) . ' · ' . TimeRange::between($start, $end);
    }

    private function actor(): string
    {
        $user = wp_get_current_user();
        $name = trim((string) $user->display_name);

        return $name !== '' ? $name : (string) $user->user_login;
    }
}
