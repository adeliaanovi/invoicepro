<?php

namespace Tests\Feature;

use App\Models\UserGoogleAccount;
use App\Services\GoogleGmailService;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class GoogleGmailServiceTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
    }

    private function account(): UserGoogleAccount
    {
        $account = new UserGoogleAccount();
        $account->email = 'sender@gmail.com';
        $account->access_token = 'fake-access-token';
        $account->expires_at = now()->addHour();
        return $account;
    }

    private function send(?string $pdf = null): string
    {
        return app(GoogleGmailService::class)->sendInvoice(
            $this->account(),
            'customer@example.com',
            'Invoice INV-2026-008',
            '<strong>Invoice attached</strong>',
            'Invoice attached',
            $pdf ?? "%PDF-1.4\n%%EOF",
            'Invoice-INV-2026-008.pdf'
        );
    }

    public function test_sends_multipart_message_with_pdf_attachment(): void
    {
        Http::fake(['https://gmail.googleapis.com/gmail/v1/users/me/messages/send' => Http::response(['id' => 'gmail-msg-1'], 200)]);
        $this->assertSame('gmail-msg-1', $this->send());
        Http::assertSent(function ($request) {
            if (! $request->hasHeader('Authorization', 'Bearer fake-access-token')) {
                return false;
            }
            $encoded = $request->data()['raw'] ?? '';
            $mime = base64_decode(strtr($encoded, '-_', '+/'), true);
            return is_string($mime)
                && str_contains($mime, 'From: sender@gmail.com')
                && str_contains($mime, 'To: customer@example.com')
                && str_contains($mime, 'multipart/mixed')
                && str_contains($mime, 'multipart/alternative')
                && str_contains($mime, 'application/pdf')
                && str_contains($mime, 'Invoice-INV-2026-008.pdf');
        });
    }

    public function test_rejects_invalid_pdf_before_network_call(): void
    {
        Http::fake();
        $this->expectException(RuntimeException::class);
        try {
            $this->send('not a pdf');
        } finally {
            Http::assertNothingSent();
        }
    }

    public function test_handles_gmail_api_rejection_without_exposing_response(): void
    {
        Http::fake(['https://gmail.googleapis.com/gmail/v1/users/me/messages/send' => Http::response(['error' => ['message' => 'sensitive-token-value']], 403)]);
        try {
            $this->send();
            $this->fail('Expected Gmail API failure.');
        } catch (RuntimeException $e) {
            $this->assertStringNotContainsString('sensitive-token-value', $e->getMessage());
            $this->assertStringContainsString('403', $e->getMessage());
        }
    }
}
