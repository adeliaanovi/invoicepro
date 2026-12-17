<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>{{ $reminderSubjectText ?? 'Pengingat Pembayaran' }} - Invoice #{{ $invoice->invoice_number }}</title>
    <style>
        body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
        table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
        img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
        body { margin: 0; padding: 0; width: 100% !important; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #f1f5f9; padding: 24px 0; }
        .container { max-width: 600px; width: 100%; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
        .header { background: #0f172a; padding: 24px 28px; color: #ffffff; }
        .header-title { font-size: 18px; font-weight: 700; color: #ffffff; margin: 0; line-height: 1.25; }
        .content { padding: 28px; }
        .badge { display: inline-block; padding: 4px 10px; font-size: 11px; font-weight: 600; text-transform: uppercase; border-radius: 9999px; letter-spacing: 0.5px; white-space: nowrap; }
        .badge-warning { background-color: #fef3c7; color: #92400e; }
        .badge-danger { background-color: #fee2e2; color: #991b1b; }
        .badge-info { background-color: #e0e7ff; color: #3730a3; }
        .reminder-box { border-radius: 8px; padding: 16px 18px; margin-bottom: 24px; border-left: 4px solid #2563eb; background-color: #eff6ff; }
        .reminder-box-overdue { border-left-color: #dc2626; background-color: #fef2f2; }
        .info-table { width: 100%; background-color: #f8fafc; border-radius: 8px; margin-bottom: 24px; }
        .info-col { vertical-align: top; padding: 12px 16px; font-size: 13px; }
        .items-table { width: 100%; border-collapse: collapse; margin-top: 16px; table-layout: fixed; }
        .items-table th { background-color: #f8fafc; border-bottom: 2px solid #e2e8f0; padding: 10px 8px; font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
        .items-table td { padding: 10px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; vertical-align: top; word-break: break-word; }
        .col-item { text-align: left; }
        .col-qty { text-align: center; width: 45px; white-space: nowrap; }
        .col-price { text-align: right; width: 95px; white-space: nowrap; }
        .col-total { text-align: right; width: 105px; white-space: nowrap; }
        .totals-table { width: 100%; border-collapse: collapse; }
        .totals-table td { padding: 6px 8px; font-size: 13px; }
        .totals-label { color: #64748b; text-align: right; }
        .totals-val { text-align: right; font-weight: 600; color: #0f172a; white-space: nowrap; }
        .grand-total td { font-size: 15px; font-weight: 700; color: #0f172a; border-top: 2px solid #e2e8f0; padding-top: 10px !important; }
        .grand-total .totals-val { color: #dc2626; font-size: 17px; }
        .pay-button { display: inline-block; background-color: #2563eb; color: #ffffff !important; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 28px; border-radius: 8px; margin-top: 12px; text-align: center; }
        .bank-box { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-top: 20px; font-size: 13px; }
        .footer { background-color: #f8fafc; padding: 20px 24px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; }

        @media only screen and (max-width: 600px) {
            .wrapper { padding: 0 !important; }
            .container { border-radius: 0 !important; width: 100% !important; max-width: 100% !important; }
            .header { padding: 18px 16px !important; }
            .header-title { font-size: 16px !important; }
            .content { padding: 20px 16px !important; }
            .info-col { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 10px 12px !important; }
            .items-table { font-size: 12px !important; }
            .items-table th { padding: 8px 4px !important; font-size: 10px !important; }
            .items-table td { padding: 8px 4px !important; font-size: 12px !important; }
            .col-qty { width: 32px !important; }
            .col-price { width: 70px !important; font-size: 11px !important; }
            .col-total { width: 78px !important; font-size: 12px !important; }
            .totals-spacer { display: none !important; width: 0 !important; }
            .totals-cell { width: 100% !important; }
            .totals-table { width: 100% !important; }
            .totals-label { text-align: left !important; width: 50% !important; }
            .totals-val { text-align: right !important; width: 50% !important; }
            .pay-button { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 12px 16px !important; }
            .footer { padding: 16px !important; }
        }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="container">
            <!-- Header -->
            <div class="header">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                        <td style="vertical-align: middle;">
                            @if (!empty($safeLogoUrl))
                                <img src="{{ $safeLogoUrl }}" alt="{{ $companyName }}" style="max-height: 38px; max-width: 160px; display: block; margin-bottom: 8px;">
                            @endif
                            <h1 class="header-title">{{ $companyName }}</h1>
                        </td>
                        <td align="right" style="vertical-align: middle;">
                            @php
                                $isOverdueType = in_array(strtoupper($reminderType ?? ''), ['H+3', 'H+7']);
                            @endphp
                            <span class="badge {{ $isOverdueType ? 'badge-danger' : 'badge-warning' }}">
                                {{ $reminderSubjectText ?? 'Pengingat Pembayaran' }}
                            </span>
                        </td>
                    </tr>
                </table>
            </div>

            <!-- Content -->
            <div class="content">
                <!-- Reminder Message Box -->
                <div class="reminder-box {{ $isOverdueType ? 'reminder-box-overdue' : '' }}">
                    <strong style="color: {{ $isOverdueType ? '#991b1b' : '#1e40af' }}; font-size: 14px; display: block; margin-bottom: 4px;">
                        {{ $reminderSubjectText ?? 'Pengingat Pembayaran' }}
                    </strong>
                    <p style="margin: 0; font-size: 13px; line-height: 1.5; color: {{ $isOverdueType ? '#7f1d1d' : '#1e3a8a' }};">
                        {{ $reminderDescription }}
                    </p>
                </div>

                <!-- Info Table: Customer & Invoice Meta -->
                <table class="info-table" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                        <td class="info-col" width="55%">
                            <span style="font-size: 11px; font-weight: 600; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">Ditujukan Kepada:</span>
                            <strong style="color: #0f172a; font-size: 14px; display: block;">{{ $customerName }}</strong>
                            @if (!empty($customerAddress))
                                <span style="color: #64748b; font-size: 12px; display: block; margin-top: 2px;">{{ $customerAddress }}</span>
                            @endif
                            @if (!empty($customerEmail))
                                <span style="color: #64748b; font-size: 12px; display: block;">{{ $customerEmail }}</span>
                            @endif
                        </td>
                        <td class="info-col" width="45%">
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px;">
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">No. Invoice:</td>
                                    <td align="right" style="font-weight: 600; color: #0f172a; padding: 2px 0;">#{{ $invoice->invoice_number }}</td>
                                </tr>
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">Jatuh Tempo:</td>
                                    <td align="right" style="font-weight: 700; color: {{ $isOverdueType ? '#dc2626' : '#0f172a' }}; padding: 2px 0;">
                                        {{ $formattedDueDate }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">Status:</td>
                                    <td align="right" style="padding: 2px 0;">
                                        @if ($hasPartialPayment)
                                            <span style="color: #d97706; font-weight: 600;">Dibayar Sebagian</span>
                                        @else
                                            <span style="color: #dc2626; font-weight: 600;">Belum Dibayar</span>
                                        @endif
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>

                <!-- Items Table jika ada item -->
                @if ($invoice->items && $invoice->items->count() > 0)
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th class="col-item">Deskripsi</th>
                                <th class="col-qty">Qty</th>
                                <th class="col-price">Harga</th>
                                <th class="col-total">Jumlah</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach ($invoice->items as $item)
                                <tr>
                                    <td class="col-item">
                                        <strong style="color: #0f172a;">{{ $item->product_name }}</strong>
                                        @if (!empty($item->description))
                                            <br><span style="color: #64748b; font-size: 11px;">{{ $item->description }}</span>
                                        @endif
                                    </td>
                                    <td class="col-qty">{{ $item->quantity }}</td>
                                    <td class="col-price">{{ $currency }} {{ number_format($item->unit_price, 0, ',', '.') }}</td>
                                    <td class="col-total">{{ $currency }} {{ number_format($item->total, 0, ',', '.') }}</td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                @endif

                <!-- Totals & Balance Due Breakdown -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 16px;">
                    <tr>
                        <td class="totals-spacer" width="45%">&nbsp;</td>
                        <td class="totals-cell" width="55%">
                            <table class="totals-table">
                                <tr>
                                    <td class="totals-label">Total Tagihan:</td>
                                    <td class="totals-val">{{ $formattedTotal }}</td>
                                </tr>
                                @if ($hasPartialPayment)
                                    <tr>
                                        <td class="totals-label" style="color: #166534;">Telah Dibayar:</td>
                                        <td class="totals-val" style="color: #166534;">- {{ $formattedAmountPaid }}</td>
                                    </tr>
                                @endif
                                <tr class="grand-total">
                                    <td class="totals-label" style="font-weight: 700; color: #0f172a;">Sisa Tagihan:</td>
                                    <td class="totals-val">{{ $formattedBalanceDue }}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>

                <!-- Rekening Bank jika tersedia -->
                @if (!empty($bankDetails) && !empty($bankDetails['bank_account_number']))
                    <div class="bank-box">
                        <strong style="color: #0f172a; font-size: 13px; display: block; margin-bottom: 6px;">Informasi Transfer Bank:</strong>
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
                            @if (!empty($bankDetails['bank_name']))
                                <tr>
                                    <td width="110" style="color: #64748b; padding: 2px 0;">Bank:</td>
                                    <td style="font-weight: 600; color: #0f172a; padding: 2px 0;">{{ $bankDetails['bank_name'] }}</td>
                                </tr>
                            @endif
                            @if (!empty($bankDetails['bank_account_number']))
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">No. Rekening:</td>
                                    <td style="font-weight: 600; color: #0f172a; padding: 2px 0;">{{ $bankDetails['bank_account_number'] }}</td>
                                </tr>
                            @endif
                            @if (!empty($bankDetails['bank_account_name']))
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">Atas Nama:</td>
                                    <td style="font-weight: 600; color: #0f172a; padding: 2px 0;">{{ $bankDetails['bank_account_name'] }}</td>
                                </tr>
                            @endif
                        </table>
                    </div>
                @endif

                <!-- Tombol Pembayaran Invoice -->
                @if (!empty($paymentUrl))
                    <div style="text-align: center; margin-top: 24px; margin-bottom: 20px;">
                        <a href="{{ $paymentUrl }}" target="_blank" class="pay-button">
                            Lihat Invoice & Bayar / Upload Bukti Transfer
                        </a>
                        <p style="font-size: 12px; color: #64748b; margin-top: 10px;">
                            Klik tombol di atas untuk membayar atau mengunggah bukti transfer Anda.
                        </p>
                    </div>
                @endif

                <!-- Notes / Terms -->
                @if (!empty($invoice->notes) || !empty($invoice->terms))
                    <div style="margin-top: 20px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 14px;">
                        @if (!empty($invoice->notes))
                            <p style="margin: 0 0 6px 0;"><strong>Catatan:</strong> {{ $invoice->notes }}</p>
                        @endif
                        @if (!empty($invoice->terms))
                            <p style="margin: 0;"><strong>Syarat & Ketentuan:</strong> {{ $invoice->terms }}</p>
                        @endif
                    </div>
                @endif
            </div>

            <!-- Footer -->
            <div class="footer">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #334155;">{{ $companyName }}</p>
                <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 1.4;">
                    {{ $companyAddress ?: '' }}
                    @if (!empty($companyPhone)) &bull; Telp: {{ $companyPhone }} @endif
                    @if (!empty($companyEmail)) &bull; Email: {{ $companyEmail }} @endif
                </p>
                <p style="margin: 10px 0 0 0; color: #cbd5e1; font-size: 11px;">
                    Email ini dibuat secara otomatis oleh sistem {{ config('app.name', 'InvoicePro') }}.
                </p>
            </div>
        </div>
    </div>
</body>
</html>
