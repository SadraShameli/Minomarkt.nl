<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionAllocation
{
    /** @param array<int, int> $refunds */
    public function __construct(
        public int $id,
        public int $orderId,
        public int $itemId,
        public OptionStockKey $key,
        public int $quantity,
        public int $consumed,
        public int $restored,
        public OptionAllocationState $state,
        public string $holdUntil,
        public array $refunds = [],
        public int $voided = 0,
    ) {
    }

    public static function forDemand(int $orderId, OptionStockDemand $demand, string $holdUntil): self
    {
        return new self(id: 0, orderId: $orderId, itemId: $demand->itemId, key: $demand->key, quantity: $demand->quantity, consumed: 0, restored: 0, state: OptionAllocationState::Reserved, holdUntil: $holdUntil);
    }

    public function persistedAs(int $id): self
    {
        return $this->changed(id: $id);
    }

    public function reserved(int $quantity, string $until): self
    {
        if (in_array($this->state, [OptionAllocationState::Consumed, OptionAllocationState::Committed], true)) {
            throw new OptionInventoryRejected();
        }

        if ($quantity < array_sum($this->refunds)) {
            throw new OptionInventoryRejected();
        }

        return $this->changed(quantity: $quantity, consumed: 0, restored: 0, state: OptionAllocationState::Reserved, holdUntil: $until, voided: array_sum($this->refunds));
    }

    public function committed(): self
    {
        return $this->changed(consumed: 0, restored: 0, state: OptionAllocationState::Committed, voided: $this->state === OptionAllocationState::Released ? array_sum($this->refunds) : $this->voided);
    }

    public function unconsumedQuantity(): int
    {
        return $this->quantity - $this->voided;
    }

    public function consumedAs(int $quantity): self
    {
        if ($quantity < 0 || $quantity > $this->unconsumedQuantity()) {
            throw new OptionInventoryRejected();
        }

        return $this->changed(consumed: $quantity, restored: 0, state: OptionAllocationState::Consumed);
    }

    public function released(): self
    {
        return $this->changed(restored: $this->consumed, state: OptionAllocationState::Released);
    }

    public function heldAgain(string $until): self
    {
        return $this->changed(consumed: 0, restored: 0, state: OptionAllocationState::Reserved, holdUntil: $until, voided: array_sum($this->refunds));
    }

    public function refunded(int $refundId, int $quantity): self
    {
        if (isset($this->refunds[$refundId])) {
            if ($this->refunds[$refundId] !== $quantity) {
                throw new OptionInventoryRejected();
            }

            return $this;
        }
        if ($refundId <= 0 || $quantity <= 0 || $quantity > $this->quantity - array_sum($this->refunds) || ($this->state === OptionAllocationState::Consumed && $this->consumed > 0 && $quantity > $this->outstanding())) {
            throw new OptionInventoryRejected();
        }
        $refunds = $this->refunds;
        $refunds[$refundId] = $quantity;
        if (in_array($this->state, [OptionAllocationState::Reserved, OptionAllocationState::Committed], true)) {
            if ($quantity > $this->unconsumedQuantity()) {
                throw new OptionInventoryRejected();
            }

            return $this->changed(voided: $this->voided + $quantity, refunds: $refunds);
        }
        $returned = $this->state === OptionAllocationState::Consumed && $this->consumed > 0 ? $quantity : 0;

        return $this->changed(restored: $this->restored + $returned, refunds: $refunds);
    }

    public function outstanding(): int
    {
        return $this->consumed - $this->restored;
    }

    /** @param array<int, int>|null $refunds */
    private function changed(?int $quantity = null, ?int $consumed = null, ?int $restored = null, ?OptionAllocationState $state = null, ?string $holdUntil = null, ?array $refunds = null, ?int $id = null, ?int $voided = null): self
    {
        return new self(id: $id ?? $this->id, orderId: $this->orderId, itemId: $this->itemId, key: $this->key, quantity: $quantity ?? $this->quantity, consumed: $consumed ?? $this->consumed, restored: $restored ?? $this->restored, state: $state ?? $this->state, holdUntil: $holdUntil ?? $this->holdUntil, refunds: $refunds ?? $this->refunds, voided: $voided ?? $this->voided);
    }
}
