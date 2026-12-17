<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Konfirmasi Pembayaran #{{ $invoice->invoice_number }}</title>
    <style>
        body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
        table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
        img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
        body { margin: 0; padding: 0; width: 100% !important; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #f1f5f9; padding: 24px 0; }
        .container { max-width: 600px; width: 100%; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,.05); }
        .header { background: #0f172a; padding: 24px 28px; }
        .header-title { font-size: 18px; font-weight: 700; color: #ffffff; margin: 0; }
        .header-sub { font-size: 13px; color: #94a3b8; margin: 4px 0 0; }
        .success-banner { background: #dcfce7; border-left: 4px solid #16a34a; padding: 16px 20px; margin: 24px 0 8px; border-radius: 0 8px 8px 0; }
        .success-banner p { margin: 0; font-size: 14px; color: #166534; }
        .content { padding: 28px; }
        .section-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #64748b; margin: 24px 0 10px; }
        .detail-table { width: 100%; border-collapse: collapse; }
        .detail-table td { padding: 8px 0; font-size: 13px; border-bottom: 1px solid #f1f5f9; }
        .detail-label { color: #64748b; width: 45%; }
        .detail-value { color: #0f172a; font-weight: 600; text-align: right; }
        .amount-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0; }
        .amount-row { display: flex; justify-content: space-between; font-size: 13px; padding: 4px 0; }
        .amount-total { font-size: 16px; font-weight: 700; color: #2563eb; border-top: 2px solid #e2e8f0; padding-top: 10px; margin-top: 6px; }
        .badge-paid { display: inline-block; background: #dcfce7; color: #166534; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 3px 10px; border-radius: 9999px; }
        .footer { background-color: #f8fafc; padding: 20px 24px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; }
        @media only screen and (max-width: 600px) {
            .wrapper { padding: 0 !important; }
            .container { border-radius: 0 !important; }
            .content { padding: 20px 16px !important; }
        }
    </style>
</head>
<body>
<div class="wrapper">
<table class="container" role="presentation" cellpadding="0" cellspacing="0">
    <!-- HEADER -->
    <tr>
        <td class="header">
            @if (!empty($safeLogoUrl))
                <img src="{{ $safeLogoUrl }}" alt="{{ $companyName }}" height="36" style="max-width:160px;margin-bottom:12px;display:block;">
            @endif
            <p class="header-title">{{ $companyName }}</p>
            <p class="header-sub">Konfirmasi Pembayaran</p>
            @if (!empty($receiptUrl))
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
           style="margin-top:28px;">
        <tr>
            <td align="center">
                <a href="{{ $receiptUrl }}"
                   target="_blank"
                   style="display:inline-block;
                          background-color:#2563eb;
                          color:#ffffff;
                          text-decoration:none;
                          font-size:14px;
                          font-weight:700;
                          padding:14px 28px;
                          border-radius:8px;">
                    Lihat Bukti Pembayaran
                </a>
            </td>
        </tr>
    </table>
@endif
        </td>
    </tr>

    <!-- CONTENT -->
    <tr>
        <td class="content">

            <!-- Success Banner -->
            <div class="success-banner">
                <p>✅ <strong>Pembayaran Diterima</strong></p>
                <p style="margin-top:4px;">Halo {{ $customerName }}, pembayaran Anda untuk invoice
                    <strong>#{{ $invoice->invoice_number }}</strong> telah kami terima.
                </p>
            </div>

            <!-- Detail Pembayaran -->
            <p class="section-title">Detail Pembayaran</p>
            <table class="detail-table">
                <tr>
                    <td class="detail-label">No. Invoice</td>
                    <td class="detail-value">#{{ $invoice->invoice_number }}</td>
                </tr>
                <tr>
                    <td class="detail-label">Tanggal Bayar</td>
                    <td class="detail-value">{{ $paidAt }}</td>
                </tr>
                <tr>
                    <td class="detail-label">Metode Pembayaran</td>
                    <td class="detail-value">{{ $paymentMethod }}</td>
                </tr>
                @if ($payment->transaction_id)
                <tr>
                    <td class="detail-label">ID Transaksi</td>
                    <td class="detail-value" style="font-size:11px;word-break:break-all;">{{ $payment->transaction_id }}</td>
                </tr>
                @endif
            </table>

            <!-- Ringkasan Tagihan -->
            <p class="section-title">Ringkasan Tagihan</p>
            <table style="width:100%;border-collapse:collapse;">
                <tr>
                    <td style="font-size:13px;color:#64748b;padding:5px 0;">Total Invoice</td>
                    <td style="font-size:13px;text-align:right;padding:5px 0;">{{ $formattedTotal }}</td>
                </tr>
                <tr>
                    <td style="font-size:13px;color:#64748b;padding:5px 0;">Pembayaran Ini</td>
                    <td style="font-size:13px;text-align:right;padding:5px 0;color:#16a34a;font-weight:700;">{{ $formattedAmount }}</td>
                </tr>
                @if (!$isFullyPaid)
                <tr>
                    <td style="font-size:13px;color:#64748b;padding:5px 0;">Sisa Tagihan</td>
                    <td style="font-size:13px;text-align:right;padding:5px 0;color:#dc2626;font-weight:700;">{{ $formattedBalanceDue }}</td>
                </tr>
                @endif
                <tr>
                    <td style="font-size:13px;padding:10px 0 5px;border-top:2px solid #e2e8f0;">
                        <strong>Status</strong>
                    </td>
                    <td style="text-align:right;padding:10px 0 5px;border-top:2px solid #e2e8f0;">
                        @if ($isFullyPaid)
                            <span class="badge-paid">Lunas</span>
                        @else
                            <span style="display:inline-block;background:#fef3c7;color:#92400e;font-size:11px;font-weight:700;text-transform:uppercase;padding:3px 10px;border-radius:9999px;">Sebagian Terbayar</span>
                        @endif
                    </td>
                </tr>
            </table>

            @if (!$isFullyPaid)
            <div style="margin-top:16px;background:#fef9c3;border:1px solid #fde68a;border-radius:8px;padding:12px 14px;font-size:13px;color:#78350f;">
                Masih ada sisa tagihan sebesar <strong>{{ $formattedBalanceDue }}</strong>.
                Silakan lakukan pembayaran berikutnya sesuai instruksi dari {{ $companyName }}.
            </div>
            @endif

        </td>
    </tr>

    <!-- FOOTER -->
    <tr>
        <td class="footer">
            <p style="margin:0 0 4px;">{{ $companyName }}
                @if (!empty($companyEmail)) &mdash; <a href="mailto:{{ $companyEmail }}" style="color:#2563eb;">{{ $companyEmail }}</a>@endif
                @if (!empty($companyPhone)) &mdash; {{ $companyPhone }}@endif
            </p>
            <p style="margin:0;color:#94a3b8;">Email ini dikirim otomatis oleh sistem InvoicePro. Jangan balas email ini.</p>
        </td>
    </tr>
</table>
</div>
</body>
</html>