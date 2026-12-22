<?php

declare(strict_types=1);

namespace App\Cli;

use App\Core\EnvironmentType;
use App\ThirdParty\Notifications\Emails\Testing\TestCustomer;
use App\ThirdParty\Notifications\Emails\Testing\TestMailCatalog;
use App\ThirdParty\Notifications\Emails\Testing\TestMailMessage;
use App\ThirdParty\Notifications\Emails\Testing\TestMailRenderer;

final class MailTestCommand extends Command
{
    private const TO_FLAG = 'to';

    private const ONLY_FLAG = 'only';

    private const ORDER_FLAG = 'order';

    private const LIST_FLAG = 'list';

    private const EXPORT_FLAG = 'export';

    private const SECONDS_BETWEEN_MAILS = 1;

    protected string $name = 'mino mail test';

    protected string $shortDesc = 'Stuurt elke e-mail van de site als test naar één adres: --to=<adres van een account> [--only=afhaalbevestiging,wachtwoord] [--order=<nummer> om gerechten uit die bestelling te gebruiken] [--list toont alle namen] [--export schrijft de mails als JSON-regels]. Lokaal: make mails.';

    public function handle(array $args, array $assoc): void
    {
        $to = sanitize_email((string) \WP_CLI\Utils\get_flag_value($assoc, self::TO_FLAG, ''));
        $customer = $to !== '' ? TestCustomer::forEmail($to) : null;
        if ($customer === null) {
            \WP_CLI::error('Geef met --to het e-mailadres van een bestaand account op.');

            return;
        }

        $orderId = (int) \WP_CLI\Utils\get_flag_value($assoc, self::ORDER_FLAG, 0);
        $source = $orderId > 0 ? wc_get_order($orderId) : null;
        if ($orderId > 0 && !$source instanceof \WC_Order) {
            \WP_CLI::error(sprintf('Bestelling %d bestaat niet.', $orderId));

            return;
        }

        $catalog = TestMailCatalog::for($customer, $source instanceof \WC_Order ? $source : null);
        if ((bool) \WP_CLI\Utils\get_flag_value($assoc, self::LIST_FLAG, false)) {
            foreach ($catalog->mails as $index => $mail) {
                \WP_CLI::line(sprintf('%02d  %-55s %s', $index + 1, $mail->key, $mail->label));
            }

            return;
        }

        $only = array_values(array_filter(array_map('trim', explode(',', (string) \WP_CLI\Utils\get_flag_value($assoc, self::ONLY_FLAG, '')))));
        $unknown = array_diff($only, $catalog->keys());
        if ($unknown !== []) {
            \WP_CLI::error(sprintf('Onbekende e-mail: %s. Gebruik --list voor alle namen.', implode(', ', $unknown)));

            return;
        }

        $export = (bool) \WP_CLI\Utils\get_flag_value($assoc, self::EXPORT_FLAG, false);
        if (!$export && EnvironmentType::current()->isLocalDevelopment()) {
            \WP_CLI::error('Deze omgeving kan zelf geen e-mail bezorgen. Gebruik: make mails.');

            return;
        }

        $this->run($only !== [] ? $catalog->only($only) : $catalog, $customer->user->user_email, $export);
    }

    private function run(TestMailCatalog $catalog, string $to, bool $export): void
    {
        $renderer = new TestMailRenderer();
        $sent = 0;
        $failed = [];

        foreach ($catalog->mails as $index => $mail) {
            try {
                $captured = $renderer->render($mail);
            } catch (\Throwable $error) {
                $failed[] = sprintf('%s (%s)', $mail->key, $error->getMessage());

                continue;
            }

            if ($captured === []) {
                $failed[] = sprintf('%s (geen e-mail gemaakt)', $mail->key);
            }

            foreach ($captured as $message) {
                $message = TestMailMessage::create($to, $index + 1, $message);
                if ($export) {
                    \WP_CLI::line((string) wp_json_encode($message->withEmbeddedThemeImages(), JSON_THROW_ON_ERROR));

                    continue;
                }

                if (!$message->send()) {
                    \WP_CLI::error(sprintf('Verzenden gestopt bij %s: de mailserver weigerde het bericht.', $message->subject));

                    return;
                }
                ++$sent;
                \WP_CLI::log($message->subject);
                sleep(self::SECONDS_BETWEEN_MAILS);
            }
        }

        if ($failed !== []) {
            \WP_CLI::error('Niet gemaakt: ' . implode('; ', $failed));

            return;
        }

        if (!$export) {
            \WP_CLI::success(sprintf('%d testmails verstuurd naar %s.', $sent, $to));
        }
    }
}
