<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Config\OptionsRepository;
use App\Core\Content\PostType;
use App\Core\WooContext;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockLease;
use App\Helpers\DatabaseLockScope;
use App\Order\Order;
use App\Order\OrderMeta;
use App\Order\OrderStatus;
use App\Product\OptionBindingField;
use App\Product\Product;
use App\ThirdParty\ACF\PostTypes\PostTypeOptionGroup;
use App\ThirdParty\Checkout\CheckoutResumption;
use App\ThirdParty\Pickup\PickupHold;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final class OptionInventory
{
    private const string MANAGED = '1';

    /** @var array<int, true> */
    private array $refreshed = [];

    /** @var array<int, DatabaseLockLease> */
    private array $adminLeases = [];

    /** @var array<int, int> */
    private array $adminDepth = [];

    public function __construct(
        private readonly OptionGroupRegistry $registry,
        private readonly OptionValidator $validator,
        private readonly OptionAllocationStore $store = new OptionAllocationStore(),
        private readonly OptionsRepository $options = new OptionsRepository(),
        private readonly ?\DateTimeImmutable $now = null,
    ) {
    }

    public function validateAddition(int $productId, OptionChoices $choices, int|float $quantity): void
    {
        $this->refreshed = [];
        $demands = $this->cartDemands();
        $demands = [...$demands, ...$this->demandsFor($productId, $choices, self::quantity($quantity))];
        $this->assertCapacity($demands, CheckoutResumption::current()?->orderId() ?? 0);
    }

    public function validateUpdate(string $cartKey, int|float $quantity): void
    {
        if ($quantity <= 0) {
            return;
        }
        $this->refreshed = [];
        $this->assertCapacity($this->cartDemands($cartKey, self::quantity($quantity)), CheckoutResumption::current()?->orderId() ?? 0);
    }

    public function validateCart(): void
    {
        $this->refreshed = [];
        $this->assertCapacity($this->cartDemands(), CheckoutResumption::current()?->orderId() ?? 0);
    }

    public function reserve(\WC_Order $order): void
    {
        $this->atomicOrder($order, function (\WC_Order $fresh, array $allocations): void {
            $this->guardLegacyReduction($fresh, $allocations);
            $until = $this->holdUntil($fresh);
            foreach ($allocations as $index => $allocation) {
                if (in_array($allocation->state, [OptionAllocationState::Consumed, OptionAllocationState::Committed], true) && $fresh->has_status([WcOrderStatus::PENDING, WcOrderStatus::FAILED])) {
                    if ($allocation->state === OptionAllocationState::Consumed) {
                        OptionStockField::load($allocation->key)->giveBack($allocation->outstanding());
                    }
                    $allocations[$index] = $this->store->save($allocation->heldAgain($until));
                }
            }
            $demands = $this->orderDemands($fresh);
            $this->assertCapacity($demands, (int) $fresh->get_id());
            $targets = [];
            foreach ($demands as $demand) {
                $targets[$this->allocationIdentity($demand->itemId, $demand->key)] = $demand;
            }
            foreach ($allocations as $allocation) {
                $identity = $this->allocationIdentity($allocation->itemId, $allocation->key);
                if (!isset($targets[$identity])) {
                    $this->releaseAllocation($allocation);
                    continue;
                }
                $demand = $targets[$identity];
                if ($allocation->state === OptionAllocationState::Consumed) {
                    if ($allocation->quantity !== $demand->quantity) {
                        throw new OptionInventoryRejected();
                    }
                } else {
                    $this->store->save($allocation->reserved($demand->quantity, $until));
                }
                unset($targets[$identity]);
            }
            foreach ($targets as $demand) {
                $this->store->save(OptionAllocation::forDemand((int) $fresh->get_id(), $demand, $until));
            }
            if ($demands !== []) {
                $fresh->update_meta_data(OrderMeta::OPTION_STOCK_MANAGED->value, self::MANAGED);
                $fresh->save_meta_data();
            }
        });
    }

    public function prepareResumption(int $orderId): void
    {
        $order = Order::findFresh($orderId)?->wc();
        if ($order !== null) {
            $this->withOrder($order, function (\WC_Order $fresh, array $allocations): void {
                $this->guardLegacyReduction($fresh, $allocations);
            });
        }
    }

    public function synchronize(int $orderId, OptionInventoryOperation $operation = OptionInventoryOperation::Synchronize): void
    {
        $order = Order::findFresh($orderId)?->wc();
        if ($order === null || !$this->hasOptions($order) && (string) $order->get_meta(OrderMeta::OPTION_STOCK_MANAGED->value) !== self::MANAGED) {
            return;
        }
        $this->withOrder($order, function (\WC_Order $fresh, array $allocations) use ($operation): void {
            $status = (string) $fresh->get_status();
            $unpaid = in_array($status, [WcOrderStatus::PENDING, WcOrderStatus::FAILED], true);
            if ($status === WcOrderStatus::CANCELLED || ($operation === OptionInventoryOperation::Restore && !$unpaid)) {
                $this->store->atomic(function () use ($allocations): void {
                    foreach ($allocations as $allocation) {
                        $this->releaseAllocation($allocation);
                    }
                });
                $this->reviewUnrecorded($fresh, $allocations);

                return;
            }
            if ($unpaid) {
                $this->store->atomic(function () use ($fresh, $allocations): void {
                    foreach ($allocations as $allocation) {
                        if (in_array($allocation->state, [OptionAllocationState::Consumed, OptionAllocationState::Committed], true)) {
                            if ($allocation->state === OptionAllocationState::Consumed) {
                                OptionStockField::load($allocation->key)->giveBack($allocation->outstanding());
                            }
                            $this->store->save($allocation->heldAgain($this->holdUntil($fresh)));
                        }
                    }
                });

                return;
            }
            if ($status === WcOrderStatus::REFUNDED) {
                $this->store->atomic(function () use ($allocations): void {
                    foreach ($allocations as $allocation) {
                        if ($allocation->state === OptionAllocationState::Reserved) {
                            $this->store->save($allocation->released());
                        }
                    }
                });

                return;
            }
            if (!in_array($status, [WcOrderStatus::PROCESSING, WcOrderStatus::ON_HOLD, WcOrderStatus::COMPLETED, ...OrderStatus::activeValues()], true)) {
                return;
            }
            if ($allocations === []) {
                $this->reviewUnrecorded($fresh, $allocations);

                return;
            }
            $itemIds = [];
            foreach ($fresh->get_items() as $item) {
                if ($item instanceof \WC_Order_Item_Product) {
                    $itemIds[] = (int) $item->get_id();
                }
            }
            $pending = array_values(array_filter($allocations, static fn (OptionAllocation $allocation): bool => $allocation->state !== OptionAllocationState::Consumed && in_array($allocation->itemId, $itemIds, true)));
            if ($pending === []) {
                return;
            }
            $this->completeAllocations($fresh, $pending, $itemIds);
        });
    }

    public function releaseFailedCheckout(\WC_Order $order): void
    {
        try {
            $this->atomicOrder($order, function (\WC_Order $fresh, array $allocations): void {
                foreach ($allocations as $allocation) {
                    if ($allocation->state === OptionAllocationState::Reserved) {
                        $this->store->save($allocation->released());
                    }
                }
            });
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino OptionInventory] Failed checkout %d release requires review: %s.', $order->get_id(), $error::class));
        }
    }

    /** @param array<string, mixed> $args */
    public function refundCreated(int $refundId, array $args): void
    {
        $orderId = (int) ($args['order_id'] ?? 0);
        if (empty($args['restock_items'])) {
            $this->reconcile($orderId);

            return;
        }
        $order = Order::findFresh($orderId)?->wc();
        $refund = wc_get_order($refundId);
        $items = $args['line_items'] ?? null;
        if ($order === null || !is_array($items) || !$refund instanceof \WC_Order_Refund || (int) $refund->get_parent_id() !== $orderId) {
            throw new OptionInventoryStorageUnavailable();
        }
        $refund->update_meta_data(OrderMeta::OPTION_REFUND_RESTOCK->value, self::MANAGED);
        $refund->save_meta_data();
        $quantities = [];
        foreach ($items as $itemId => $item) {
            if (is_array($item) && is_numeric($item['qty'] ?? null) && (float) $item['qty'] > 0) {
                $quantities[(int) $itemId] = self::quantity((float) $item['qty']);
            }
        }
        $this->restockRefund($order, $refundId, $quantities);
        $this->reconcile($orderId);
    }

    /** @param array<int, int> $quantities */
    private function restockRefund(\WC_Order $order, int $refundId, array $quantities): void
    {
        $this->atomicOrder($order, function (\WC_Order $fresh, array $allocations) use ($refundId, $quantities): void {
            foreach ($allocations as $allocation) {
                if (!isset($quantities[$allocation->itemId])) {
                    continue;
                }
                $refunded = $allocation->refunded($refundId, $quantities[$allocation->itemId]);
                OptionStockField::load($allocation->key)->giveBack($refunded->restored - $allocation->restored);
                $this->store->save($refunded);
            }
            $this->reviewUnrecorded($fresh, $allocations);
        });
    }

    public function recordFailure(int $orderId, \Throwable $error): void
    {
        error_log(sprintf('[Mino OptionInventory] Order %d requires reconciliation: %s.', $orderId, $error::class));
        try {
            $order = Order::findFresh($orderId);
            if ($order === null) {
                return;
            }
            if (!$order->needsOptionStockReview()) {
                $order->wc()->add_order_note(__('Optievoorraad: de voorraadboeking is niet afgerond. Controleer de voorraad voordat je deze bestelling verder verwerkt.', 'minomarkt'));
            }
            $order->wc()->update_meta_data(OrderMeta::OPTION_STOCK_REVIEW->value, self::MANAGED);
            $order->wc()->save_meta_data();
        } catch (\Throwable $noteError) {
            error_log(sprintf('[Mino OptionInventory] Order %d review note failed: %s.', $orderId, $noteError::class));
        }
    }

    public function reconcile(int $orderId): bool
    {
        return DatabaseLock::run(DatabaseLockScope::OptionInventoryOrder, (string) $orderId, function () use ($orderId): bool {
            $order = Order::findFresh($orderId)?->wc();
            if ($order === null) {
                return $this->releaseOrphanedReservations($orderId);
            }
            foreach ($order->get_refunds() as $refund) {
                if (!(bool) $refund->get_meta(OrderMeta::OPTION_REFUND_RESTOCK->value)) {
                    continue;
                }
                $quantities = [];
                foreach ($refund->get_items() as $item) {
                    if ($item instanceof \WC_Order_Item_Product && (float) $item->get_quantity() < 0) {
                        $originalId = (int) $item->get_meta(OrderMeta::REFUNDED_ITEM_ID->value, true);
                        if ($originalId > 0) {
                            $quantities[$originalId] = self::quantity(-(float) $item->get_quantity());
                        }
                    }
                }
                $this->restockRefund($order, (int) $refund->get_id(), $quantities);
            }
            $this->synchronize($orderId);
            $this->withOrder($order, function (\WC_Order $fresh, array $allocations): void {
                if ($fresh->has_status([WcOrderStatus::REFUNDED])) {
                    $ids = [];
                    foreach ($fresh->get_items() as $item) {
                        if ($item instanceof \WC_Order_Item_Product) {
                            $ids[] = (int) $item->get_id();
                        }
                    }
                    $this->materializeCommitted($fresh, $ids);
                }
            });
            $allocations = $this->store->forOrder($orderId);
            if ($allocations === []) {
                return false;
            }
            foreach ($allocations as $allocation) {
                if ($allocation->state === OptionAllocationState::Committed) {
                    throw new OptionInventoryRejected();
                }
            }
            $fresh = Order::requireFresh($orderId)->wc();
            $fresh->delete_meta_data(OrderMeta::OPTION_STOCK_REVIEW->value);
            $fresh->save_meta_data();

            return true;
        }, static fn (): never => throw new OptionInventoryBusy());
    }

    public function lockPostSave(int|string $postId): void
    {
        if (!is_numeric($postId) || (int) $postId <= 0) {
            return;
        }
        $id = (int) $postId;
        $scope = match (get_post_type($id)) {
            PostType::Product->value => DatabaseLockScope::OptionInventoryProduct,
            PostTypeOptionGroup::$postTypeName => DatabaseLockScope::OptionInventoryGroup,
            default => null,
        };
        if ($scope === null) {
            return;
        }
        if (isset($this->adminLeases[$id])) {
            $this->adminDepth[$id]++;

            return;
        }
        $lease = DatabaseLock::lease($scope, (string) $id);
        if ($lease === null) {
            throw new OptionInventoryBusy();
        }
        $this->adminLeases[$id] = $lease;
        $this->adminDepth[$id] = 1;
    }

    public function releasePostSave(int|string $postId): void
    {
        $id = is_numeric($postId) ? (int) $postId : 0;
        if (!isset($this->adminLeases[$id])) {
            return;
        }
        $this->adminDepth[$id]--;
        if ($this->adminDepth[$id] === 0) {
            $this->registry->invalidateAll();
            $this->adminLeases[$id]->release();
            unset($this->adminLeases[$id], $this->adminDepth[$id]);
        }
    }

    public function releasePostLocks(): void
    {
        foreach ($this->adminLeases as $lease) {
            $lease->release();
        }
        $this->adminLeases = [];
        $this->adminDepth = [];
    }

    /** @return list<OptionStockDemand> */
    private function cartDemands(?string $changedKey = null, ?int $changedQuantity = null): array
    {
        $demands = [];
        foreach (WooContext::cart()?->get_cart() ?? [] as $key => $item) {
            $quantity = $key === $changedKey ? $changedQuantity : (float) ($item['quantity'] ?? 0);
            if ($quantity === null || $quantity <= 0) {
                continue;
            }
            if (!empty($item[ProductOptionsPipeline::REQUIRES_REVIEW_KEY])) {
                throw new OptionInventoryRejected([__('De productopties zijn gewijzigd. Verwijder het product en kies de opties opnieuw.', 'minomarkt')]);
            }
            $choices = OptionChoices::fromStored($item[ProductOptionsPipeline::CART_META_KEY] ?? null);
            $demands = [...$demands, ...$this->demandsFor((int) ($item['product_id'] ?? 0), $choices, self::quantity($quantity))];
        }

        return $demands;
    }

    /**
     * @param list<int>|null $onlyItems
     * @return list<OptionStockDemand>
     */
    private function orderDemands(\WC_Order $order, ?array $onlyItems = null): array
    {
        $demands = [];
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product || ($onlyItems !== null && !in_array((int) $item->get_id(), $onlyItems, true)) || (float) $item->get_quantity() <= 0) {
                continue;
            }
            $choices = $this->choicesForItem($item);
            $demands = [...$demands, ...$this->demandsFor((int) $item->get_product_id(), $choices, self::quantity($item->get_quantity()), (int) $item->get_id())];
        }

        return $demands;
    }

    /** @return list<OptionStockDemand> */
    private function demandsFor(int $productId, OptionChoices $choices, int $quantity, int $itemId = 0): array
    {
        $this->freshProduct($productId);
        $product = Product::find($productId);
        if ($product === null || !$product->wc()->is_in_stock() || !$product->wc()->is_purchasable()) {
            throw Product::isOpenToVisitor($productId)
                ? new OptionInventoryRejected([], $product?->name() ?? '')
                : new OptionInventoryRejected([Product::unavailableMessage()]);
        }
        $result = $this->validator->validate($productId, $choices->input());
        if (!$result['valid']) {
            throw new OptionInventoryRejected(array_values($result['errors']), Product::find($productId)?->name() ?? '');
        }
        if (!$choices->sameAs(OptionChoices::fromStored($result['normalized']))) {
            throw new OptionInventoryRejected([__('De productopties zijn gewijzigd. Verwijder het product en kies de opties opnieuw.', 'minomarkt')], Product::find($productId)?->name() ?? '');
        }
        $demands = [];
        foreach ($choices->choices as $choice) {
            $group = $this->registry->getByKey($productId, $choice->group);
            if ($group === null) {
                throw new OptionInventoryRejected();
            }
            $demands[] = new OptionStockDemand(new OptionStockKey($productId, $group->id, $choice->slug), $quantity, $itemId);
        }

        return $demands;
    }

    /** @param list<OptionStockDemand> $demands */
    private function assertCapacity(array $demands, int $excludeOrder): void
    {
        $requirements = [];
        foreach ($demands as $demand) {
            $identity = $demand->key->identity();
            $requirements[$identity] = isset($requirements[$identity]) ? $requirements[$identity]->withAdded($demand) : $demand;
        }
        foreach ($requirements as $requirement) {
            $field = OptionStockField::load($requirement->key);
            if ($field->quantity === null) {
                continue;
            }
            $available = $field->quantity - $this->store->heldQuantity($requirement->key, $excludeOrder, $this->utcNow());
            if ($requirement->quantity > $available) {
                throw new OptionInventoryRejected([], Product::find($requirement->key->productId)?->name() ?? '');
            }
        }
    }

    /**
     * @param list<OptionAllocation> $pending
     * @param list<int> $itemIds
     */
    private function completeAllocations(\WC_Order $order, array $pending, array $itemIds): void
    {
        $this->store->atomic(function () use ($pending): void {
            foreach ($pending as $allocation) {
                if ($allocation->state === OptionAllocationState::Reserved && $allocation->holdUntil > $this->utcNow()) {
                    $this->store->save($allocation->committed());
                }
            }
        });
        $current = $this->pendingAllocations((int) $order->get_id(), $itemIds);
        $unclaimed = array_values(array_filter($current, static fn (OptionAllocation $allocation): bool => $allocation->state !== OptionAllocationState::Committed));
        if ($unclaimed !== []) {
            $this->store->atomic(function () use ($order, $current, $unclaimed): void {
                $ids = array_values(array_unique(array_map(static fn (OptionAllocation $allocation): int => $allocation->itemId, $unclaimed)));
                $validated = $this->orderDemands($order, $ids);
                $allowed = [];
                foreach ($validated as $demand) {
                    $allowed[$this->allocationIdentity($demand->itemId, $demand->key)] = $demand->quantity;
                }
                foreach ($unclaimed as $allocation) {
                    if (($allowed[$this->allocationIdentity($allocation->itemId, $allocation->key)] ?? 0) !== $allocation->quantity) {
                        throw new OptionInventoryRejected();
                    }
                }
                $targets = array_map(static fn (OptionAllocation $allocation): OptionAllocation => $allocation->state === OptionAllocationState::Committed ? $allocation : $allocation->committed(), $current);
                $this->assertCapacity($this->allocationDemands($targets), (int) $order->get_id());
                foreach ($unclaimed as $allocation) {
                    $this->store->save($allocation->committed());
                }
            });
        }
        $this->materializeCommitted($order, $itemIds);
    }

    /** @param list<int> $itemIds */
    private function materializeCommitted(\WC_Order $order, array $itemIds): void
    {
        $this->store->atomic(function () use ($order, $itemIds): void {
            $committed = array_values(array_filter($this->pendingAllocations((int) $order->get_id(), $itemIds), static fn (OptionAllocation $allocation): bool => $allocation->state === OptionAllocationState::Committed));
            $this->assertCapacity($this->allocationDemands($committed), (int) $order->get_id());
            $quantities = [];
            foreach ($order->get_items() as $item) {
                if ($item instanceof \WC_Order_Item_Product && (float) $item->get_quantity() > 0) {
                    $quantities[(int) $item->get_id()] = self::quantity($item->get_quantity());
                }
            }
            foreach ($committed as $allocation) {
                if (($quantities[$allocation->itemId] ?? 0) !== $allocation->quantity) {
                    throw new OptionInventoryRejected();
                }
                $quantity = $allocation->unconsumedQuantity();
                if ($quantity > 0) {
                    $this->requireStockTarget($allocation->key);
                }
                $used = $quantity > 0 ? OptionStockField::load($allocation->key)->take($quantity) : 0;
                $this->store->save($allocation->consumedAs($used));
            }
        });
    }

    /**
     * @param list<OptionAllocation> $allocations
     * @return list<OptionStockDemand>
     */
    private function allocationDemands(array $allocations): array
    {
        $demands = [];
        foreach ($allocations as $allocation) {
            if ($allocation->unconsumedQuantity() > 0) {
                $demands[] = new OptionStockDemand($allocation->key, $allocation->unconsumedQuantity(), $allocation->itemId);
            }
        }

        return $demands;
    }

    /**
     * @param list<int> $itemIds
     * @return list<OptionAllocation>
     */
    private function pendingAllocations(int $orderId, array $itemIds): array
    {
        return array_values(array_filter($this->store->forOrder($orderId), static fn (OptionAllocation $allocation): bool => $allocation->state !== OptionAllocationState::Consumed && in_array($allocation->itemId, $itemIds, true)));
    }

    private function requireStockTarget(OptionStockKey $key): void
    {
        $this->freshProduct($key->productId);
        foreach ($this->registry->getForProduct($key->productId) as $group) {
            if ($group->id === $key->groupId && $this->registry->findOption($key->productId, $group->key, $key->slug) !== null) {
                return;
            }
        }

        throw new OptionInventoryRejected();
    }

    /** @param \Closure(\WC_Order, list<OptionAllocation>): void $work */
    private function atomicOrder(\WC_Order $order, \Closure $work): void
    {
        $this->withOrder($order, function (\WC_Order $fresh, array $allocations) use ($work): void {
            $this->store->atomic(static function () use ($work, $fresh, $allocations): void {
                $work($fresh, $allocations);
            });
        });
    }

    /** @param \Closure(\WC_Order, list<OptionAllocation>): void $work */
    private function withOrder(\WC_Order $order, \Closure $work): void
    {
        $orderId = (int) $order->get_id();
        if ($orderId <= 0) {
            throw new OptionInventoryStorageUnavailable();
        }
        DatabaseLock::run(DatabaseLockScope::OptionInventoryOrder, (string) $orderId, function () use ($orderId, $work): void {
            $fresh = Order::findFresh($orderId)?->wc();
            if ($fresh === null) {
                throw new OptionInventoryStorageUnavailable();
            }
            $this->store->install();
            $allocations = $this->store->forOrder($orderId);
            $products = [];
            foreach ($fresh->get_items() as $item) {
                if ($item instanceof \WC_Order_Item_Product && (int) $item->get_product_id() > 0) {
                    $products[] = (int) $item->get_product_id();
                }
            }
            foreach ($allocations as $allocation) {
                $products[] = $allocation->key->productId;
            }
            $products = array_values(array_unique($products));
            sort($products, SORT_NUMERIC);
            $this->withLocks(DatabaseLockScope::OptionInventoryProduct, $products, function () use ($products, $fresh, $orderId, $work): void {
                $groups = [];
                foreach ($products as $productId) {
                    wp_cache_delete($productId, 'post_meta');
                    acf_get_store('values')->reset();
                    foreach (Product::find($productId)?->optionGroupBindings() ?? [] as $binding) {
                        $groupId = (int) ($binding[OptionBindingField::Group->value] ?? 0);
                        if ($groupId > 0) {
                            $groups[] = $groupId;
                        }
                    }
                }
                $groups = array_values(array_unique($groups));
                sort($groups, SORT_NUMERIC);
                $this->withLocks(DatabaseLockScope::OptionInventoryGroup, $groups, function () use ($products, $fresh, $orderId, $work): void {
                    $this->refreshed = [];
                    try {
                        $work($fresh, $this->store->forOrder($orderId));
                    } catch (OptionInventoryRejected $error) {
                        if ($error->requiresReview) {
                            $this->reviewUnrecorded($fresh, $this->store->forOrder($orderId));
                        }

                        throw $error;
                    } finally {
                        foreach ($products as $productId) {
                            wp_cache_delete($productId, 'post_meta');
                            $this->registry->invalidate($productId);
                        }
                        acf_get_store('values')->reset();
                        $this->refreshed = [];
                    }
                    EdgeCacheTag::purgeProductOptions();
                });
            });
        }, static fn (): never => throw new OptionInventoryBusy());
    }

    /**
     * @param list<int> $ids
     * @param \Closure(): void $work
     */
    private function withLocks(DatabaseLockScope $scope, array $ids, \Closure $work): void
    {
        $id = array_shift($ids);
        if ($id === null) {
            $work();

            return;
        }
        DatabaseLock::run($scope, (string) $id, function () use ($scope, $ids, $work): void {
            $this->withLocks($scope, $ids, $work);
        }, static fn (): never => throw new OptionInventoryBusy());
    }

    private function releaseOrphanedReservations(int $orderId): bool
    {
        $allocations = $this->store->forOrder($orderId);
        foreach ($allocations as $allocation) {
            if ($allocation->state !== OptionAllocationState::Reserved && $allocation->state !== OptionAllocationState::Released) {
                throw new OptionInventoryStorageUnavailable();
            }
        }
        foreach ($allocations as $allocation) {
            $this->releaseAllocation($allocation);
        }

        return $allocations !== [];
    }

    private function releaseAllocation(OptionAllocation $allocation): void
    {
        if ($allocation->state === OptionAllocationState::Released) {
            return;
        }
        if ($allocation->state === OptionAllocationState::Consumed) {
            OptionStockField::load($allocation->key)->giveBack($allocation->outstanding());
        }
        $this->store->save($allocation->released());
    }

    /** @param list<OptionAllocation> $allocations */
    private function guardLegacyReduction(\WC_Order $order, array $allocations): void
    {
        if ($allocations === [] && $this->hasTrackedOptions($order) && $order->get_order_stock_reduced('edit')) {
            throw new OptionInventoryRejected([__('De optievoorraad van deze eerdere bestelling moet eerst worden gecontroleerd. Neem contact met ons op.', 'minomarkt')], requiresReview: true);
        }
    }

    /** @param list<OptionAllocation> $allocations */
    private function reviewUnrecorded(\WC_Order $order, array $allocations): void
    {
        $knownMovement = (string) $order->get_meta(OrderMeta::OPTION_STOCK_MANAGED->value) === self::MANAGED || $order->get_order_stock_reduced('edit');
        if ($allocations !== [] || !$knownMovement || !$this->hasTrackedOptions($order) || (string) $order->get_meta(OrderMeta::OPTION_STOCK_REVIEW->value) === self::MANAGED) {
            return;
        }
        $order->add_order_note(__('Optievoorraad: er is geen voorraadboeking voor deze historische bestelling. Controleer de optievoorraad handmatig; er is geen voorraad bij verzonnen.', 'minomarkt'));
        $order->update_meta_data(OrderMeta::OPTION_STOCK_REVIEW->value, self::MANAGED);
        $order->save_meta_data();
        error_log(sprintf('[Mino OptionInventory] Historical order %d requires stock reconciliation.', $order->get_id()));
    }

    private function hasOptions(\WC_Order $order): bool
    {
        foreach ($order->get_items() as $item) {
            if ($item instanceof \WC_Order_Item_Product) {
                $value = $item->get_meta(OrderMeta::ITEM_OPTIONS->value, true);
                if ($value !== '' && $value !== null && $value !== '[]' && $value !== []) {
                    return true;
                }
            }
        }

        return false;
    }

    private function hasTrackedOptions(\WC_Order $order): bool
    {
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }
            $productId = (int) $item->get_product_id();
            $this->freshProduct($productId);
            foreach ($this->choicesForItem($item)->choices as $choice) {
                $group = $this->registry->getByKey($productId, $choice->group);
                if ($group === null || OptionStockField::load(new OptionStockKey($productId, $group->id, $choice->slug))->quantity !== null) {
                    return true;
                }
            }
        }

        return false;
    }

    private function choicesForItem(\WC_Order_Item_Product $item): OptionChoices
    {
        $raw = $item->get_meta(OrderMeta::ITEM_OPTIONS->value, true);
        if (is_string($raw)) {
            $raw = $raw === '' ? [] : json_decode($raw, true, 16);
            if (!is_array($raw)) {
                throw new OptionInventoryRejected();
            }
        }

        return OptionChoices::fromStored($raw);
    }

    private function freshProduct(int $productId): void
    {
        if (!isset($this->refreshed[$productId])) {
            $this->registry->freshForProduct($productId);
            $this->refreshed[$productId] = true;
        }
    }

    private function allocationIdentity(int $itemId, OptionStockKey $key): string
    {
        return $itemId . '|' . $key->identity();
    }

    private function holdUntil(\WC_Order $order): string
    {
        $minutes = $this->options->pickup()->unpaidHoldMinutes();
        $until = PickupHold::expiresAt($order, $minutes);

        return $until !== null && $until > $this->clock()
            ? $until->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s')
            : PickupHold::renewedUntil($this->clock(), $minutes);
    }

    private function clock(): \DateTimeImmutable
    {
        return $this->now ?? new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    private function utcNow(): string
    {
        return $this->clock()->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }

    private static function quantity(int|float $quantity): int
    {
        if (!is_finite((float) $quantity) || $quantity <= 0 || $quantity > PHP_INT_MAX || floor((float) $quantity) !== (float) $quantity) {
            throw new OptionInventoryRejected();
        }

        return (int) $quantity;
    }
}
