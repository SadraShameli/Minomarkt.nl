<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final class TestOrder extends \WC_Order
{
    /** @var list<\WC_Order_Refund> */
    private array $testRefunds = [];

    /** @var array<int, int> */
    private array $refundedQuantities = [];

    /**
     * @param array<int, int> $quantities
     */
    public function refund(float $amount, string $reason, array $quantities): void
    {
        $refund = new \WC_Order_Refund();
        $refund->set_amount((string) $amount);
        $refund->set_reason($reason);

        $this->testRefunds[] = $refund;
        $this->refundedQuantities = $quantities;
    }

    /**
     * @return list<\WC_Order_Refund>
     */
    public function get_refunds()
    {
        return $this->testRefunds;
    }

    public function get_total_refunded()
    {
        return (string) array_sum(array_map(static fn (\WC_Order_Refund $refund): float => (float) $refund->get_amount(), $this->testRefunds));
    }

    public function get_total_tax_refunded()
    {
        $total = (float) $this->get_total();

        return $total > 0.0 ? round((float) $this->get_total_refunded() * (float) $this->get_total_tax() / $total, 2) : 0.0;
    }

    public function get_total_tax_refunded_by_rate_id($rate_id)
    {
        return $this->get_total_tax_refunded();
    }

    public function get_qty_refunded_for_item($item_id, $item_type = 'line_item')
    {
        return -1 * ($this->refundedQuantities[$item_id] ?? 0);
    }

    public function save()
    {
        return $this->get_id();
    }

    /**
     * @return void
     */
    public function save_meta_data()
    {
    }

    /**
     * @param string $note
     * @param int $is_customer_note
     * @param bool $added_by_user
     * @param array<string, mixed> $meta_data
     */
    public function add_order_note($note, $is_customer_note = 0, $added_by_user = false, $meta_data = [])
    {
        return 0;
    }
}
