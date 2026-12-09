<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\LoyaltyOptions;
use App\Order\OrderHook;
use App\Order\OrderMeta;

final class OrderLedgerReconciler implements Bootable
{
    private const PRIORITY = 20;

    private const CHECKOUT_MARK_PRIORITY = PHP_INT_MIN;

    private const MANAGED = '1';

    /** @var array<int, true> */
    private array $reconciling = [];

    /** @var array<int, int> */
    private array $previousCustomers = [];

    /** @var array<int, true> */
    private array $checkoutObjects = [];

    /** @var array<int, true> */
    private array $checkoutOrderIds = [];

    /** @var array<int, true> */
    private array $lockTimedOut = [];

    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
        private readonly LoyaltyLedgerFailureNotifier $failures = new LoyaltyLedgerFailureNotifier(),
    ) {
    }

    public function boot(): void
    {
        add_action('woocommerce_checkout_create_order', [$this, 'onCheckoutCreateOrder'], self::CHECKOUT_MARK_PRIORITY);
        add_action('woocommerce_checkout_order_created', [$this, 'onCheckoutOrderCreated'], self::PRIORITY);
        add_action('woocommerce_checkout_order_exception', [$this, 'onCheckoutOrderException'], self::PRIORITY);
        add_action('woocommerce_before_pay_action', [$this, 'guardPayment'], self::PRIORITY);
        add_action('woocommerce_before_order_object_save', [$this, 'onBeforeOrderSave'], self::PRIORITY);
        add_action('woocommerce_after_order_object_save', [$this, 'onOrderSaved'], self::PRIORITY);
        add_action(OrderHook::STATUS_CHANGED->value, [$this, 'onStatusChanged'], self::PRIORITY, 4);
        add_action('woocommerce_order_refunded', [$this, 'onRefund'], self::PRIORITY);
        add_action('woocommerce_order_partially_refunded', [$this, 'onRefund'], self::PRIORITY);
        add_action('woocommerce_refund_deleted', [$this, 'onRefundDeleted'], self::PRIORITY, 2);
        add_action('woocommerce_before_trash_order', [$this, 'onBeforeTrash'], self::PRIORITY, 2);
        add_action('woocommerce_before_delete_order', [$this, 'onBeforeDelete'], self::PRIORITY, 2);
        add_action(OrderHook::GUEST_CLAIMED->value, [$this, 'onGuestClaimed'], self::PRIORITY, 2);
    }

    public function reconcile(\WC_Order $order, ?OrderLifecycleState $override = null): LedgerReconciliationResult
    {
        return $this->reconcileFor(
            $order,
            (int) $order->get_customer_id(),
            $override,
            $this->scopeOf($order),
            ShortfallPolicy::CapAndFlag,
            LedgerTrigger::Manual,
        );
    }

    public function voidOpenOrdersFor(int $userId): int
    {
        if ($userId <= 0) {
            return 0;
        }

        $orders = wc_get_orders([
            'customer_id' => $userId,
            'limit' => -1,
        ]);

        $open = array_values(array_filter(
            is_array($orders) ? $orders : [],
            static fn (mixed $order): bool => $order instanceof \WC_Order && !OrderLifecycleClassifier::classify($order)->isFulfilled(),
        ));

        $unsettled = [];
        foreach ($open as $order) {
            $result = $this->guarded($order, LedgerTrigger::Erasure, fn (): LedgerReconciliationResult => $this->reconcileFor(
                $order,
                $userId,
                null,
                $this->scopeOf($order),
                ShortfallPolicy::CapAndFlag,
                LedgerTrigger::Erasure,
            ));

            if (!$result->isSettled()) {
                $unsettled[(int) $order->get_id()] = (string) $order->get_order_number();
            }
        }

        $voided = 0;
        foreach ($open as $order) {
            if (isset($unsettled[(int) $order->get_id()])) {
                continue;
            }

            $result = $this->guarded($order, LedgerTrigger::Erasure, fn (): LedgerReconciliationResult => $this->reconcileFor(
                $order,
                $userId,
                OrderLifecycleState::Voided,
                LedgerScope::Managed,
                ShortfallPolicy::CapAndFlag,
                LedgerTrigger::Erasure,
            ));

            if (!$result->isSettled()) {
                $unsettled[(int) $order->get_id()] = (string) $order->get_order_number();
            } elseif ($result->changed()) {
                $voided++;
            }
        }

        if ($unsettled !== []) {
            throw new \RuntimeException(sprintf(
                __('de punten van bestelling %s konden niet worden verwerkt. Er is niets gewist; probeer het opnieuw.', 'minomarkt'),
                implode(', ', $unsettled),
            ));
        }

        return $voided;
    }

    public function onCheckoutCreateOrder(mixed $order): void
    {
        if (!$order instanceof \WC_Order) {
            return;
        }

        $this->checkoutObjects[spl_object_id($order)] = true;
        if ($order->get_id() > 0) {
            $this->checkoutOrderIds[$order->get_id()] = true;
        }
    }

    public function onCheckoutOrderCreated(mixed $order): void
    {
        if (!$order instanceof \WC_Order) {
            return;
        }

        $this->releaseCheckout($order);

        $result = $this->guarded($order, LedgerTrigger::Checkout, fn (): LedgerReconciliationResult => $this->reconcileFor(
            $order,
            (int) $order->get_customer_id(),
            null,
            LedgerScope::Managed,
            ShortfallPolicy::Reject,
            LedgerTrigger::Checkout,
        ));

        if ($result->redemptionShortfall) {
            $this->rejectCheckout($order, CheckoutRejectionReason::InsufficientBalance);
        }

        if ($result->status === LedgerReconciliationStatus::LockUnavailable) {
            $this->rejectCheckout($order, CheckoutRejectionReason::LockUnavailable);
        }

        if (!$result->isSettled()) {
            $this->rejectCheckout($order, CheckoutRejectionReason::PersistenceFailure);
        }
    }

    public function guardPayment(\WC_Order $order): void
    {
        if (wc_notice_count('error') > 0) {
            return;
        }
        try {
            $this->onCheckoutOrderCreated($order);
        } catch (LoyaltyCheckoutRejected $error) {
            wc_add_notice($error->getMessage(), 'error');
        }
    }

    public function onCheckoutOrderException(mixed $order): void
    {
        if ($order instanceof \WC_Order) {
            $this->releaseCheckout($order);
        }
    }

    public function onBeforeOrderSave(mixed $order): void
    {
        if (!$order instanceof \WC_Order) {
            return;
        }

        try {
            $this->prepareSave($order);
        } catch (\Throwable $e) {
            $this->failures->ledgerWriteFailed($order, $e, LedgerTrigger::OrderSaved);
        }
    }

    public function onOrderSaved(mixed $order): void
    {
        if (!$order instanceof \WC_Order || $order->get_id() <= 0) {
            return;
        }

        $orderId = (int) $order->get_id();
        $previousCustomer = $this->previousCustomers[$orderId] ?? null;
        unset($this->previousCustomers[$orderId]);

        if (isset($this->checkoutObjects[spl_object_id($order)])) {
            $this->checkoutOrderIds[$orderId] = true;
        }

        if ($previousCustomer !== null && $previousCustomer > 0) {
            $this->guarded($order, LedgerTrigger::Reassignment, fn (): LedgerReconciliationResult => $this->reconcileFor(
                $order,
                $previousCustomer,
                OrderLifecycleState::Voided,
                LedgerScope::Managed,
                ShortfallPolicy::CapAndFlag,
                LedgerTrigger::Reassignment,
            ));
        }

        if (isset($this->checkoutOrderIds[$orderId]) || ($previousCustomer === null && !self::isManaged($order))) {
            return;
        }

        $trigger = $previousCustomer !== null ? LedgerTrigger::Reassignment : LedgerTrigger::OrderSaved;
        $this->guarded($order, $trigger, fn (): LedgerReconciliationResult => $this->reconcileFor(
            $order,
            (int) $order->get_customer_id(),
            null,
            LedgerScope::Managed,
            ShortfallPolicy::CapAndFlag,
            $trigger,
        ));
    }

    public function onStatusChanged(mixed $orderId, mixed $from = '', mixed $to = '', mixed $order = null): void
    {
        $order = $this->resolve($orderId, $order);
        if ($order === null || isset($this->checkoutOrderIds[(int) $order->get_id()])) {
            return;
        }

        $this->reconcileEvent($order, null, LedgerTrigger::StatusChanged);
    }

    public function onRefund(mixed $orderId): void
    {
        $order = $this->resolve($orderId, null);
        if ($order !== null) {
            $this->reconcileEvent($order, null, LedgerTrigger::Refund);
        }
    }

    public function onRefundDeleted(mixed $refundId, mixed $orderId = 0): void
    {
        $order = $this->resolve($orderId, null);
        if ($order !== null) {
            $this->reconcileEvent($order, null, LedgerTrigger::Refund);
        }
    }

    public function onBeforeTrash(mixed $orderId, mixed $order = null): void
    {
        $order = $this->resolve($orderId, $order);
        if ($order !== null) {
            $this->reconcileEvent($order, OrderLifecycleState::Voided, LedgerTrigger::Trash);
        }
    }

    public function onBeforeDelete(mixed $orderId, mixed $order = null): void
    {
        $order = $this->resolve($orderId, $order);
        if ($order !== null) {
            $this->reconcileEvent($order, OrderLifecycleState::Voided, LedgerTrigger::Delete);
        }
    }

    public function onGuestClaimed(mixed $orderId, mixed $order = null): void
    {
        $order = $this->resolve($orderId, $order);
        if ($order === null) {
            return;
        }

        $this->guarded($order, LedgerTrigger::GuestClaim, fn (): LedgerReconciliationResult => $this->reconcileFor(
            $order,
            (int) $order->get_customer_id(),
            null,
            LedgerScope::Managed,
            ShortfallPolicy::CapAndFlag,
            LedgerTrigger::GuestClaim,
        ));
    }

    private function reconcileEvent(\WC_Order $order, ?OrderLifecycleState $override, LedgerTrigger $trigger): void
    {
        $this->guarded($order, $trigger, fn (): LedgerReconciliationResult => $this->reconcileFor(
            $order,
            (int) $order->get_customer_id(),
            $override,
            $this->scopeOf($order),
            ShortfallPolicy::CapAndFlag,
            $trigger,
        ));
    }

    /**
     * @param \Closure(): LedgerReconciliationResult $work
     */
    private function guarded(\WC_Order $order, LedgerTrigger $trigger, \Closure $work): LedgerReconciliationResult
    {
        try {
            return $work();
        } catch (\Throwable $e) {
            $this->failures->ledgerWriteFailed($order, $e, $trigger);

            return LedgerReconciliationResult::failed();
        }
    }

    private function reconcileFor(
        \WC_Order $order,
        int $userId,
        ?OrderLifecycleState $override,
        LedgerScope $scope,
        ShortfallPolicy $policy,
        LedgerTrigger $trigger,
    ): LedgerReconciliationResult {
        $orderId = (int) $order->get_id();
        if ($userId <= 0 || $orderId <= 0 || isset($this->reconciling[$orderId]) || !$this->tracksCustomer($userId, $order)) {
            return LedgerReconciliationResult::noop();
        }

        $settlement = OrderLifecycleClassifier::classify($order, $override);
        $position = OrderLedgerPosition::of(LoyaltyAccount::loadFor($userId), $orderId);
        if ($this->targetFor($order, $settlement, $position, $scope)->isMetBy($position)) {
            return LedgerReconciliationResult::noop();
        }

        if (isset($this->lockTimedOut[$userId])) {
            return LedgerReconciliationResult::lockUnavailable();
        }

        $this->reconciling[$orderId] = true;
        try {
            $result = LoyaltyAccount::withLock($userId, fn (LoyaltyAccount $account): LedgerReconciliationResult => $this->settle(
                self::reloaded($order),
                $account,
                $override,
                $scope,
                $policy,
            ));

            $this->report($order, $userId, $result, $trigger, $policy);

            return $result;
        } catch (LoyaltyLockUnavailable) {
            $this->lockTimedOut[$userId] = true;
            if ($policy === ShortfallPolicy::CapAndFlag) {
                $this->failures->lockTimeout($order, $trigger);
            }

            return LedgerReconciliationResult::lockUnavailable();
        } finally {
            unset($this->reconciling[$orderId]);
        }
    }

    private function settle(
        \WC_Order $order,
        LoyaltyAccount $account,
        ?OrderLifecycleState $override,
        LedgerScope $scope,
        ShortfallPolicy $policy,
    ): LedgerReconciliationResult {
        $orderId = (int) $order->get_id();
        $position = OrderLedgerPosition::of($account, $orderId);
        $target = $this->targetFor($order, OrderLifecycleClassifier::classifyUncached($order, $override), $position, $scope);
        $earnedDelta = $target->earned - $position->earned;
        $redeemedDelta = $target->redeemed - $position->committed;
        $shortfall = false;
        $available = 0;
        $needed = 0;

        if ($redeemedDelta > 0) {
            $available = max(0, $account->rawBalance() + $earnedDelta);
            if ($redeemedDelta > $available) {
                if ($policy === ShortfallPolicy::Reject) {
                    return new LedgerReconciliationResult(0, 0, true, $available, $redeemedDelta);
                }

                $shortfall = true;
                $needed = $redeemedDelta;
                $redeemedDelta = $available;
            }
        }

        $now = (string) current_time('mysql');
        $entries = [
            ...$this->redemptionEntries($redeemedDelta, $orderId, $now),
            ...$this->earningEntries($earnedDelta, $position, $target, $orderId, $now),
        ];

        foreach ($entries as $entry) {
            $account->append($entry);
        }

        return new LedgerReconciliationResult(
            $redeemedDelta,
            $earnedDelta,
            $shortfall,
            $available,
            $needed,
            $entries,
            balanceAfter: $account->rawBalance(),
        );
    }

    /**
     * @return list<LoyaltyEntry>
     */
    private function redemptionEntries(int $delta, int $orderId, string $now): array
    {
        if ($delta === 0) {
            return [];
        }

        return [new LoyaltyEntry(
            type: $delta > 0 ? LedgerEntryType::Redeemed : LedgerEntryType::Restored,
            points: -$delta,
            orderId: $orderId,
            date: $now,
            expiresAt: null,
        )];
    }

    /**
     * @return list<LoyaltyEntry>
     */
    private function earningEntries(int $delta, OrderLedgerPosition $position, OrderLedgerTarget $target, int $orderId, string $now): array
    {
        if ($delta < 0) {
            return [new LoyaltyEntry(LedgerEntryType::Reversed, $delta, $orderId, $now, null)];
        }

        if ($delta === 0) {
            return [];
        }

        $expiresAt = $this->expiresAt($this->options->loyalty());
        if ($position->earnedPeak > 0 || $target->entitlement <= $target->earned) {
            return [new LoyaltyEntry(LedgerEntryType::Earned, $delta, $orderId, $now, $expiresAt)];
        }

        return [
            new LoyaltyEntry(LedgerEntryType::Earned, $target->entitlement, $orderId, $now, $expiresAt),
            new LoyaltyEntry(LedgerEntryType::Reversed, $target->earned - $target->entitlement, $orderId, $now, null),
        ];
    }

    private function report(
        \WC_Order $order,
        int $userId,
        LedgerReconciliationResult $result,
        LedgerTrigger $trigger,
        ShortfallPolicy $policy,
    ): void {
        if ($trigger !== LedgerTrigger::Delete) {
            foreach ($result->entries as $entry) {
                $note = self::noteFor($entry);
                $order->add_order_note($userId === (int) $order->get_customer_id()
                    ? $note
                    : sprintf(__('%1$s (klant #%2$d)', 'minomarkt'), $note, $userId));
            }
        }

        if ($result->redemptionShortfall && $policy === ShortfallPolicy::CapAndFlag) {
            $this->failures->redemptionShortfall($order, $result->pointsNeeded, $result->availablePointsAtShortfall);
        }

        if ($result->changed() && $result->balanceAfter < 0) {
            $this->failures->negativeBalanceDetected($userId, $result->balanceAfter, (int) $order->get_id());
        }
    }

    private static function noteFor(LoyaltyEntry $entry): string
    {
        $points = abs($entry->points);

        return match ($entry->type) {
            LedgerEntryType::Redeemed => sprintf(__('Mino Punten: %d punten ingewisseld', 'minomarkt'), $points),
            LedgerEntryType::Restored => sprintf(__('Mino Punten: %d punten teruggeboekt', 'minomarkt'), $points),
            LedgerEntryType::Earned => sprintf(__('Mino Punten: %d punten gespaard', 'minomarkt'), $points),
            LedgerEntryType::Reversed => sprintf(__('Mino Punten: %d punten teruggedraaid', 'minomarkt'), $points),
            LedgerEntryType::Expired => sprintf(__('Mino Punten: %d punten vervallen', 'minomarkt'), $points),
            LedgerEntryType::ManualAdjustment => sprintf(__('Mino Punten: %d punten gecorrigeerd', 'minomarkt'), $points),
        };
    }

    private function targetFor(\WC_Order $order, OrderSettlement $settlement, OrderLedgerPosition $position, LedgerScope $scope): OrderLedgerTarget
    {
        $config = $this->options->loyalty();

        $couponPoints = LoyaltyDiscountAmount::pointsForOrder($order, $this->pointValueFor($order, $position, $config));
        $redeemed = $settlement->forcesZeroRedemption() ? 0 : (int) round($couponPoints * $settlement->retainedFraction());
        if ($scope === LedgerScope::Historical) {
            $redeemed = min($redeemed, $position->commitmentPeak);
        }

        $entitlement = $this->entitlementFor($order, $settlement, $position, $scope, $config);
        $earned = match (true) {
            $settlement->forfeitsEarning() => 0,
            $settlement->isFulfilled() => (int) round($entitlement * $settlement->retainedFraction()),
            default => $config->reverseOnCancel() ? 0 : $position->earned,
        };

        return new OrderLedgerTarget($redeemed, $earned, $entitlement);
    }

    private function entitlementFor(
        \WC_Order $order,
        OrderSettlement $settlement,
        OrderLedgerPosition $position,
        LedgerScope $scope,
        LoyaltyOptions $config,
    ): int {
        if ($position->earnedPeak > 0) {
            return $position->earnedPeak;
        }

        if (!$settlement->isFulfilled() || $scope === LedgerScope::Historical || !$config->isEnabled()) {
            return 0;
        }

        return max(0, (new PointsCalculator($config))->forOrder($order));
    }

    private function pointValueFor(\WC_Order $order, OrderLedgerPosition $position, LoyaltyOptions $config): float
    {
        $frozen = (float) $order->get_meta(OrderMeta::LOYALTY_POINT_VALUE->value);
        if ($frozen > 0.0) {
            return $frozen;
        }

        $discount = LoyaltyDiscountAmount::totalForOrder($order);
        if ($position->initialRedemption > 0 && $discount > 0.0) {
            return $discount / $position->initialRedemption;
        }

        return $config->pointValue();
    }

    private function prepareSave(\WC_Order $order): void
    {
        $orderId = (int) $order->get_id();
        $changes = $order->get_changes();
        $statusChanged = array_key_exists('status', $changes);
        $customerChanged = array_key_exists('customer_id', $changes);
        $original = $orderId > 0 && ($statusChanged || $customerChanged) ? $order->get_data() : [];

        $previousCustomer = (int) ($original['customer_id'] ?? 0);
        $isReassigned = $customerChanged && $orderId > 0 && $previousCustomer !== (int) $order->get_customer_id();
        if ($isReassigned) {
            $this->previousCustomers[$orderId] = $previousCustomer;
        }

        if ((int) $order->get_customer_id() <= 0) {
            return;
        }

        $becomesManaged = self::isManaged($order)
            || $isReassigned
            || OrderLifecycleClassifier::isLive((string) $order->get_status())
            || ($statusChanged && OrderLifecycleClassifier::isAwaitingOutcome((string) ($original['status'] ?? '')));

        if (!$becomesManaged) {
            return;
        }

        if (!self::isManaged($order)) {
            $order->update_meta_data(OrderMeta::LOYALTY_MANAGED->value, self::MANAGED);
        }

        $this->freezePointValue($order);
    }

    private function freezePointValue(\WC_Order $order): void
    {
        $userId = (int) $order->get_customer_id();
        if ($userId <= 0 || (float) $order->get_meta(OrderMeta::LOYALTY_POINT_VALUE->value) > 0.0 || LoyaltyDiscountAmount::totalForOrder($order) <= 0.0) {
            return;
        }

        $position = OrderLedgerPosition::of(LoyaltyAccount::loadFor($userId), (int) $order->get_id());
        $pointValue = $this->pointValueFor($order, $position, $this->options->loyalty());
        if ($pointValue > 0.0) {
            $order->update_meta_data(OrderMeta::LOYALTY_POINT_VALUE->value, (string) $pointValue);
        }
    }

    private function scopeOf(\WC_Order $order): LedgerScope
    {
        return self::isManaged($order) || OrderLifecycleClassifier::isLive((string) $order->get_status())
            ? LedgerScope::Managed
            : LedgerScope::Historical;
    }

    private static function isManaged(\WC_Order $order): bool
    {
        return $order->get_meta(OrderMeta::LOYALTY_MANAGED->value) === self::MANAGED;
    }

    private function tracksCustomer(int $userId, \WC_Order $order): bool
    {
        if (get_userdata($userId) === false) {
            return false;
        }

        $erasedAt = LoyaltyAccount::erasedAt($userId);
        $createdAt = $order->get_date_created();

        return $erasedAt === null || ($createdAt instanceof \WC_DateTime && $createdAt->getTimestamp() > $erasedAt);
    }

    private static function reloaded(\WC_Order $order): \WC_Order
    {
        $orderId = (int) $order->get_id();
        wp_cache_delete('order-items-' . $orderId, 'orders');

        try {
            return new \WC_Order($orderId);
        } catch (\Exception) {
            return $order;
        }
    }

    private function resolve(mixed $orderId, mixed $order): ?\WC_Order
    {
        if ($order instanceof \WC_Order) {
            return $order;
        }

        $loaded = is_numeric($orderId) ? wc_get_order((int) $orderId) : false;

        return $loaded instanceof \WC_Order ? $loaded : null;
    }

    private function releaseCheckout(\WC_Order $order): void
    {
        unset($this->checkoutObjects[spl_object_id($order)], $this->checkoutOrderIds[(int) $order->get_id()]);
    }

    private function rejectCheckout(\WC_Order $order, CheckoutRejectionReason $reason): never
    {
        $codes = [];
        foreach ($order->get_items('coupon') as $item) {
            if ($item instanceof \WC_Order_Item_Coupon && LoyaltyDiscountAmount::isMinoCouponItem($item)) {
                $codes[] = (string) $item->get_code();
            }
        }

        try {
            foreach ($codes as $code) {
                $order->remove_coupon($code);
            }
            $this->failures->checkoutRejected($order, $reason);
        } catch (\Throwable $e) {
            $this->failures->ledgerWriteFailed($order, $e, LedgerTrigger::Checkout);
        }

        if ($reason->removesCartCoupon()) {
            $this->removeCartCoupons($codes);
        }

        throw LoyaltyCheckoutRejected::because($reason);
    }

    /**
     * @param list<string> $codes
     */
    private function removeCartCoupons(array $codes): void
    {
        $cart = function_exists('WC') ? WC()->cart : null;
        if ($cart instanceof \WC_Cart) {
            foreach ($codes as $code) {
                $cart->remove_coupon($code);
            }
            $cart->calculate_totals();
        }

        $session = function_exists('WC') ? WC()->session : null;
        if ($session instanceof \WC_Session) {
            $session->set('refresh_totals', true);
        }
    }

    private function expiresAt(LoyaltyOptions $config): ?string
    {
        if ($config->expiryMode() !== ExpiryMode::Rolling) {
            return null;
        }

        return (string) wp_date('Y-m-d H:i:s', time() + ($config->expiryDays() * DAY_IN_SECONDS));
    }
}
