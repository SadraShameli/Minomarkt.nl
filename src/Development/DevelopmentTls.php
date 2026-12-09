<?php

declare(strict_types=1);

namespace App\Development;

use OpenSSLAsymmetricKey;

final readonly class DevelopmentTls
{
    private const int RENEW_BEFORE_SECONDS = 604800;

    public function __construct(private string $root)
    {
    }

    public function run(DevelopmentTlsCommand $command): string
    {
        $directory = dirname($this->certificatePath());
        if (!is_dir($directory) && !mkdir($directory, 0700, true)) {
            throw new DevelopmentTlsFailed('cannot create the certificate directory');
        }
        $lock = fopen($directory . '/.setup.lock', 'c');
        if ($lock === false) {
            throw new DevelopmentTlsFailed('cannot open the certificate setup lock');
        }
        try {
            if (!flock($lock, LOCK_EX)) {
                throw new DevelopmentTlsFailed('cannot lock certificate setup');
            }

            return $this->prepare($command);
        } finally {
            fclose($lock);
        }
    }

    private function prepare(DevelopmentTlsCommand $command): string
    {
        $authority = $this->authority();
        if (!$this->valid($this->privateKey(), $authority)) {
            $this->issue($authority);
        }
        $fingerprint = hash_file('sha256', $this->certificatePath());
        if ($fingerprint === false) {
            throw new DevelopmentTlsFailed('cannot read the certificate fingerprint');
        }

        return match ($command) {
            DevelopmentTlsCommand::Key => $this->keyPath() . "\n",
            DevelopmentTlsCommand::Certificate => $this->certificatePath() . "\n",
            DevelopmentTlsCommand::Fingerprint => $fingerprint . "\n",
        };
    }

    private function issue(OpenSSLAsymmetricKey $authority): void
    {
        DevelopmentProcess::run(['mkcert', '-install']);
        DevelopmentProcess::run(['mkcert', '-cert-file', $this->certificatePath(), '-key-file', $this->keyPath(), DevelopmentSite::HOST]);
        if (!chmod($this->keyPath(), 0600) || !$this->valid($this->privateKey(), $authority)) {
            throw new DevelopmentTlsFailed('mkcert did not issue a valid project certificate and key');
        }
    }

    private function certificatePath(): string
    {
        return $this->root . '/certs/development.crt';
    }

    private function keyPath(): string
    {
        return $this->root . '/certs/development.key';
    }

    private function privateKey(): ?OpenSSLAsymmetricKey
    {
        if (!is_file($this->keyPath())) {
            return null;
        }
        $contents = file_get_contents($this->keyPath());
        $key = $contents !== false ? openssl_pkey_get_private($contents) : false;

        return $key !== false ? $key : null;
    }

    private function valid(?OpenSSLAsymmetricKey $key, OpenSSLAsymmetricKey $authority): bool
    {
        if ($key === null || !is_file($this->certificatePath())) {
            return false;
        }
        $contents = file_get_contents($this->certificatePath());
        $certificate = $contents !== false ? openssl_x509_read($contents) : false;
        if ($certificate === false) {
            return false;
        }
        $data = openssl_x509_parse($certificate);

        return $data !== false
            && is_int($data['validTo_time_t'] ?? null)
            && $data['validTo_time_t'] > time() + self::RENEW_BEFORE_SECONDS
            && ($data['extensions']['subjectAltName'] ?? '') === 'DNS:' . DevelopmentSite::HOST
            && openssl_x509_check_private_key($certificate, $key)
            && openssl_x509_verify($certificate, $authority) === 1;
    }

    private function authority(): OpenSSLAsymmetricKey
    {
        $directory = trim(DevelopmentProcess::run(['mkcert', '-CAROOT']));
        if ($directory === '') {
            throw new DevelopmentTlsFailed('the mkcert CA directory is unavailable');
        }
        $path = $directory . '/rootCA.pem';
        if (!is_file($path)) {
            DevelopmentProcess::run(['mkcert', '-install']);
        }
        $contents = file_get_contents($path);
        $authority = $contents !== false ? openssl_pkey_get_public($contents) : false;
        if ($authority === false) {
            throw new DevelopmentTlsFailed('the mkcert CA certificate is invalid');
        }

        return $authority;
    }
}
