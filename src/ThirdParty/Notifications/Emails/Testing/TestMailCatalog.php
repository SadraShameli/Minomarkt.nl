<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Order\OrderStatus;

final readonly class TestMailCatalog
{
    /**
     * @param array<int, TestMail> $mails
     */
    private function __construct(public array $mails)
    {
    }

    public static function for(TestCustomer $customer, ?\WC_Order $source): self
    {
        $orders = TestOrderFactory::create($customer, $source);
        $sources = [
            new OrderTestMails($orders),
            new AccountTestMails($customer->user),
            new FormTestMails($customer),
            new ShopAlertTestMails($customer, $orders->order(OrderStatus::RECEIVED->value)),
            new WordPressTestMails($customer),
            new OptionalShopTestMails($customer, $orders),
            new PluginTestMails($customer),
            new AddressChangeTestMails($customer),
            new SiteAlertTestMails($customer),
        ];

        return new self(array_merge(...array_map(static fn (TestMailSource $source): array => $source->mails(), $sources)));
    }

    /**
     * @param list<string> $keys
     */
    public function only(array $keys): self
    {
        return new self(array_filter($this->mails, static fn (TestMail $mail): bool => in_array($mail->key, $keys, true)));
    }

    /**
     * @return list<string>
     */
    public function keys(): array
    {
        return array_values(array_map(static fn (TestMail $mail): string => $mail->key, $this->mails));
    }
}
