<?php

declare(strict_types=1);

namespace App\Deployment;

use App\Deployment\ContentUpgrade\ContentUpgrade;
use App\Helpers\SecretCipher;
use App\Helpers\WordPressAuthentication;
use App\Legal\LegalTexts;
use App\ThirdParty\Checkout\VatRates;
use App\ThirdParty\Notifications\ReviewRequest\CompletedOrderStart;
use RuntimeException;
use stdClass;
use Throwable;

final class HostingerDeployment
{
    /**
     * @return list<string>
     */
    public function finish(string $bundlePath): array
    {
        WordPressAuthentication::assertConfigured();

        if ($bundlePath !== '') {
            $this->applyCredentials($bundlePath);
        }

        global $wpdb;
        $values = $wpdb->get_col($wpdb->prepare(
            "SELECT option_value FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name = %s",
            $wpdb->esc_like('options_notifications_') . '%' . $wpdb->esc_like('token'),
            'options_algolia_admin_api_key',
        ));

        foreach ($values as $value) {
            if (is_string($value) && SecretCipher::isUnreadable($value)) {
                throw new RuntimeException('A deployed credential must be re-entered before opening the site.');
            }
        }

        if (!is_plugin_active('litespeed-cache/litespeed-cache.php') || !wp_using_ext_object_cache()) {
            throw new RuntimeException('The managed Hostinger object cache is not active.');
        }

        $upgrade = ContentUpgrade::run();
        LegalTexts::install();
        VatRates::installRates();
        CompletedOrderStart::fix();
        wp_cache_flush();
        do_action('litespeed_purge_all');

        return $upgrade->skippedLines();
    }

    private function applyCredentials(string $path): void
    {
        if (!is_file($path) || !is_readable($path)) {
            throw new RuntimeException('The encrypted deployment credential bundle is unavailable.');
        }

        $contents = file_get_contents($path);
        $plaintext = $contents === false ? null : SecretCipher::decrypt(trim($contents));
        if ($plaintext === null || $plaintext === '') {
            throw new RuntimeException('The deployment credential bundle cannot be authenticated.');
        }

        $records = json_decode($plaintext, false, 512, JSON_THROW_ON_ERROR);
        if (!is_array($records)) {
            throw new RuntimeException('Invalid deployment credential bundle.');
        }

        $updates = [];
        $names = [];
        foreach ($records as $record) {
            if (!$record instanceof stdClass) {
                throw new RuntimeException('Invalid deployment credential record.');
            }

            $update = CredentialUpdate::fromJson($record);
            if (in_array($update->name, $names, true) || SecretCipher::isUnreadable($update->ciphertext)) {
                throw new RuntimeException('The deployment credential update is invalid.');
            }

            $names[] = $update->name;
            $updates[] = $update;
        }

        global $wpdb;
        if ($wpdb->query('START TRANSACTION') === false) {
            throw new RuntimeException('Cannot start the credential deployment transaction.');
        }

        try {
            foreach ($updates as $update) {
                $current = $wpdb->get_var($wpdb->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name = %s FOR UPDATE", $update->name));
                if ($current === $update->ciphertext) {
                    continue;
                }
                if (!is_string($current) || !hash_equals($update->expectedHash, hash('sha256', $current))) {
                    throw new RuntimeException('A credential changed after deployment preparation.');
                }

                if ($wpdb->query($wpdb->prepare("UPDATE {$wpdb->options} SET option_value = %s WHERE option_name = %s AND SHA2(option_value, 256) = %s", $update->ciphertext, $update->name, $update->expectedHash)) !== 1) {
                    throw new RuntimeException('A credential could not be deployed atomically.');
                }
            }

            if ($wpdb->query('COMMIT') === false) {
                throw new RuntimeException('Cannot commit credential deployment.');
            }
        } catch (Throwable $error) {
            $wpdb->query('ROLLBACK');
            throw $error;
        }

        foreach ($names as $name) {
            wp_cache_delete($name, 'options');
        }
        wp_cache_delete('alloptions', 'options');
        wp_cache_delete('notoptions', 'options');
    }
}
