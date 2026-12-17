<?php

namespace App\Services;

use App\Models\UserGoogleAccount;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Symfony\Component\Mime\Email;

/**
 * Sends an already-validated invoice PDF using the owner's Gmail OAuth grant.
 * The calling controller is responsible for invoice authorization and logging.
 */
class GoogleGmailService
{
    public function sendInvoice(
        UserGoogleAccount $account,
        string $recipientEmail,
        string $subject,
        string $htmlBody,
        string $plainTextBody,
        string $pdfBytes,
        string $pdfFilename
    ): string {
        if (! filter_var($account->email, FILTER_VALIDATE_EMAIL)
            || ! filter_var($recipientEmail, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('Alamat email pengirim atau penerima tidak valid.');
        }

        if (str_contains($recipientEmail, "\r") || str_contains($recipientEmail, "\n")
            || str_contains($account->email, "\r") || str_contains($account->email, "\n")) {
            throw new RuntimeException('Alamat email tidak valid.');
        }

        // Additional defensive checks; callers must also validate the uploaded PDF.
        if (strlen($pdfBytes) < 5 || ! str_starts_with($pdfBytes, '%PDF-')
            || strlen($pdfBytes) > 10 * 1024 * 1024) {
            throw new RuntimeException('Lampiran PDF tidak valid atau terlalu besar (maksimal 10 MB).');
        }

        if ($subject === '' || trim($plainTextBody) === '' || trim($htmlBody) === '') {
            throw new RuntimeException('Konten email tidak boleh kosong.');
        }

        // A filename is metadata, never a trusted path or mail header.
        $safeFilename = preg_replace('/[^A-Za-z0-9._-]/', '_', basename(str_replace('\\', '/', $pdfFilename)));
        if (! is_string($safeFilename) || $safeFilename === '' || $safeFilename === '.' || $safeFilename === '..') {
            $safeFilename = 'Invoice.pdf';
        }
        if (! str_ends_with(strtolower($safeFilename), '.pdf')) {
            $safeFilename .= '.pdf';
        }
        $safeFilename = substr($safeFilename, 0, 180);

        $message = (new Email())
            ->from($account->email)
            ->to($recipientEmail)
            ->subject($subject)
            ->text($plainTextBody)
            ->html($htmlBody)
            ->attach($pdfBytes, $safeFilename, 'application/pdf');

        // Symfony MIME generates multipart/mixed + multipart/alternative safely.
        $rawMessage = $message->toString();
        $encoded = rtrim(strtr(base64_encode($rawMessage), '+/', '-_'), '=');

        // Uses Gmail's JSON raw-message API, not an unauthenticated SMTP relay.
        try {
            $token = $account->getFreshAccessToken();
            $response = Http::withToken($token)
                ->acceptJson()
                ->timeout(30)
                ->post('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', [
                    'raw' => $encoded,
                ]);
        } catch (\Throwable $e) {
    \Illuminate\Support\Facades\Log::error('Gmail connection or token error', [
        'exception_class' => get_class($e),
        'error_message' => $e->getMessage(),
    ]);

    throw new RuntimeException(
        'Koneksi Gmail gagal. Silakan coba kembali.',
        0,
        $e
    );
}

if (! $response->successful()) {
    $reason = $response->json('error.errors.0.reason');
    $apiStatus = $response->json('error.status');

    \Illuminate\Support\Facades\Log::warning('Gmail API rejected invoice', [
        'http_status' => $response->status(),
        'api_status' => is_string($apiStatus) ? $apiStatus : null,
        'reason' => is_string($reason) ? $reason : null,
    ]);

    throw new RuntimeException(
        $response->status() === 401
            ? 'Otorisasi Gmail kedaluwarsa. Silakan hubungkan kembali Gmail.'
            : 'Gmail API gagal mengirim email (HTTP '.$response->status().').'
    );
}

        $gmailMessageId = $response->json('id');
        if (! is_string($gmailMessageId) || $gmailMessageId === '') {
            throw new RuntimeException('Gmail tidak mengonfirmasi ID pesan terkirim.');
        }

        return $gmailMessageId;
    }
}
