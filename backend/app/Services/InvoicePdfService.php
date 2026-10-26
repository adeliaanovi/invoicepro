<?php

namespace App\Services;

use App\Mail\InvoiceMail;
use App\Models\Invoice;
use Barryvdh\DomPDF\Facade\Pdf;
use RuntimeException;

class InvoicePdfService
{
    public function generate(Invoice $invoice): string
    {
        $invoice->loadMissing([
            'customer',
            'items.product',
            'payments',
            'user.companyProfile',
        ]);

        $mail = new InvoiceMail($invoice);
        $content = $mail->content();

        $pdf = Pdf::loadView('emails.invoice', $content->with)
            ->setPaper('a4', 'portrait');

        $bytes = $pdf->output();

        if (! str_starts_with($bytes, '%PDF-')) {
            throw new RuntimeException('PDF invoice gagal dibuat.');
        }

        if (strlen($bytes) > 10 * 1024 * 1024) {
            throw new RuntimeException('PDF invoice melebihi batas 10 MB.');
        }

        return $bytes;
    }
}