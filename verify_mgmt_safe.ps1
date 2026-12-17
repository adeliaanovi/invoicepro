# ==============================================================================
# INVOICEPRO — SAFE READ-ONLY MANAGEMENT DATABASE VERIFICATION SCRIPT (FINAL)
# ==============================================================================
# SIFAT    : READ-ONLY & NON-DESTRUKTIF
# FUNGSI   : Validasi konsistensi konfigurasi & satu kali uji koneksi read-only
# KEAMANAN : Host tunggal resmi, port dinamis tervalidasi, timeout tegas, isolasi tenant
# ==============================================================================

$targetProject  = "zrresjplznffbwdgvgbc"
$testingProject = "haablgxrxfhmejjqewbu"
$bakFile        = "backend/.env.supabase.bak"

# Host resmi tunggal Session Pooler Management dari Dashboard
$approvedHost   = "aws-0-ap-south-1.pooler.supabase.com"

Write-Host "=================================================================="
Write-Host "1. VALIDASI PARAMETER KONFIGURASI MANAGEMENT"
Write-Host "   Target Project ID : $targetProject (Management)"
Write-Host "   Sumber File       : $bakFile"
Write-Host "   Approved Host     : $approvedHost"
Write-Host "=================================================================="

# 1.1 Verifikasi keberadaan file konfigurasi
if (-not (Test-Path -LiteralPath $bakFile)) {
    Write-Host "`n[ERROR] File konfigurasi $bakFile tidak ditemukan."
    exit 1
}

$content = Get-Content -LiteralPath $bakFile

# Helper ekstraksi nilai env
function Get-EnvValue([string]$key, [string[]]$lines) {
    $match = $lines | Select-String -Pattern "^${key}=" | Select-Object -First 1
    if ($match) {
        return $match.Line.Split("=", 2)[1].Trim().Trim('"').Trim("'")
    }
    return $null
}

# Helper kompatibel PowerShell 5.1 & PowerShell 7+ untuk EnvironmentVariables ProcessStartInfo
function Set-ProcessEnv([System.Diagnostics.ProcessStartInfo]$psi, [string]$name, [string]$value) {
    if ($psi.EnvironmentVariables -ne $null) {
        if ($psi.EnvironmentVariables.ContainsKey($name)) {
            $psi.EnvironmentVariables.Remove($name)
        }
        $psi.EnvironmentVariables.Add($name, $value)
    } elseif ($psi.Environment -ne $null) {
        $psi.Environment[$name] = $value
    }
}

function Clear-ProcessEnv([System.Diagnostics.ProcessStartInfo]$psi, [string]$name) {
    if ($psi.EnvironmentVariables -ne $null) {
        if ($psi.EnvironmentVariables.ContainsKey($name)) {
            $psi.EnvironmentVariables.Remove($name)
        }
    } elseif ($psi.Environment -ne $null) {
        if ($psi.Environment.ContainsKey($name)) {
            $psi.Environment.Remove($name)
        }
    }
}

$supabaseUrl = Get-EnvValue "SUPABASE_URL" $content
$dbHost      = Get-EnvValue "DB_HOST" $content
$dbPort      = Get-EnvValue "DB_PORT" $content
$dbDatabase  = Get-EnvValue "DB_DATABASE" $content
$dbUsername  = Get-EnvValue "DB_USERNAME" $content
$dbPassword  = Get-EnvValue "DB_PASSWORD" $content

# 1.2 Validasi Kelengkapan Seluruh Parameter Wajib
$missingParams = @()
if ([string]::IsNullOrWhiteSpace($supabaseUrl)) { $missingParams += "SUPABASE_URL" }
if ([string]::IsNullOrWhiteSpace($dbHost))      { $missingParams += "DB_HOST" }
if ([string]::IsNullOrWhiteSpace($dbPort))      { $missingParams += "DB_PORT" }
if ([string]::IsNullOrWhiteSpace($dbDatabase))  { $missingParams += "DB_DATABASE" }
if ([string]::IsNullOrWhiteSpace($dbUsername))  { $missingParams += "DB_USERNAME" }
if ([string]::IsNullOrWhiteSpace($dbPassword))  { $missingParams += "DB_PASSWORD" }

if ($missingParams.Count -gt 0) {
    Write-Host "`n[ERROR] Parameter wajib berikut tidak ditemukan atau bernilai kosong pada ${bakFile}:"
    foreach ($p in $missingParams) { Write-Host "  - $p" }
    exit 1
}

Write-Host "Parameter terbaca dari file:"
Write-Host "  SUPABASE_URL : $supabaseUrl"
Write-Host "  DB_HOST      : $dbHost"
Write-Host "  DB_PORT      : $dbPort"
Write-Host "  DB_DATABASE  : $dbDatabase"
Write-Host "  DB_USERNAME  : $dbUsername"

# 1.3 Pemeriksaan Konsistensi Identitas & Validasi Port
$validationFailed = $false
$failureReasons   = @()

# A. Validasi SUPABASE_URL: Wajib cocok persis dengan endpoint Management
$expectedUrl = "https://$targetProject.supabase.co"
if ($supabaseUrl -ne $expectedUrl) {
    $validationFailed = $true
    $failureReasons += "SUPABASE_URL ($supabaseUrl) tidak cocok dengan endpoint resmi Management ($expectedUrl)."
} else {
    Write-Host "`n[PASS] SUPABASE_URL cocok persis dengan Management Project ID."
}

# B. Validasi DB_USERNAME: Wajib berformat postgres.<target_project_id>
$expectedUsername = "postgres.$targetProject"
if ($dbUsername -ne $expectedUsername) {
    $validationFailed = $true
    $failureReasons += "DB_USERNAME ($dbUsername) tidak cocok. Wajib berupa '$expectedUsername' untuk Management."
} else {
    Write-Host "[PASS] DB_USERNAME konsisten persis dengan tenant Management."
}

# C. Validasi DB_HOST: Wajib cocok persis dengan Session Pooler resmi Management
if ($dbHost -ine $approvedHost) {
    $validationFailed = $true
    $failureReasons += "DB_HOST ($dbHost) tidak cocok dengan host resmi Management. Wajib persis: '$approvedHost'."
} else {
    Write-Host "[PASS] DB_HOST cocok persis dengan host resmi Management."
}

# D. Validasi DB_PORT Aktual: Memastikan port adalah bilangan bulat valid dalam rentang jaringan sah
$parsedPort = 0
$isValidPort = [int]::TryParse($dbPort, [ref]$parsedPort)
if (-not $isValidPort -or $parsedPort -lt 1 -or $parsedPort -gt 65535) {
    $validationFailed = $true
    $failureReasons += "DB_PORT ($dbPort) bukan merupakan nilai port numerik yang valid (1 - 65535)."
} else {
    Write-Host "[PASS] DB_PORT ($parsedPort) valid sebagai port jaringan."
}

# E. Penolakan Eksplisit Terhadap Host Testing (Tokyo Pooler)
if ($dbHost -ieq "aws-0-ap-northeast-1.pooler.supabase.com") {
    $validationFailed = $true
    $failureReasons += "DB_HOST ($dbHost) adalah host Testing (Tokyo). Operasi ditolak."
}

# F. Penolakan Eksplisit Terhadap Seluruh Parameter Testing Lainnya
if ($dbUsername -match $testingProject -or $supabaseUrl -match $testingProject -or $dbHost -match $testingProject) {
    $validationFailed = $true
    $failureReasons += "Terdeteksi parameter masih merujuk ke Project Testing ($testingProject). Operasi ditolak."
}

# Hentikan eksekusi jika salah satu validasi gagal
if ($validationFailed) {
    Write-Host "`n=================================================================="
    Write-Host "[HALT] VALIDASI KONSISTENSI GAGAL. KONEKSI DIBATALKAN."
    Write-Host "Penyebab pembatalan:"
    foreach ($reason in $failureReasons) {
        Write-Host "  - $reason"
    }
    Write-Host "`nTidak ada proses psql atau koneksi database yang dijalankan."
    Write-Host "Tidak ada perubahan konfigurasi atau modifikasi data."
    Write-Host "=================================================================="
    exit 1
}

Write-Host "`n[SUKSES] Seluruh parameter konsisten persis dengan Management ($targetProject)."

# ------------------------------------------------------------------------------
# 2. PERSIAPAN DAN EKSEKUSI KONEKSI READ-ONLY (TIMEOUT TEGAS 15 DETIK)
# ------------------------------------------------------------------------------
$psqlPath = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
if (-not (Test-Path -LiteralPath $psqlPath)) {
    Write-Host "`n[ERROR] Binary psql tidak ditemukan pada $psqlPath."
    exit 1
}

$procInfo = New-Object System.Diagnostics.ProcessStartInfo
$procInfo.FileName = $psqlPath
# -w : Never prompt for password (non-interaktif mutlak)
# -X : Do not read .psqlrc
$procInfo.Arguments = "-h `"$dbHost`" -p $parsedPort -U `"$dbUsername`" -d `"$dbDatabase`" -w -X -c `"SELECT current_database(), current_user, version();`""
$procInfo.RedirectStandardOutput = $true
$procInfo.RedirectStandardError  = $true
$procInfo.UseShellExecute        = $false
$procInfo.CreateNoWindow         = $true

# Kompatibilitas PowerShell 5.1 & PowerShell 7+ via helper Set-ProcessEnv
Set-ProcessEnv $procInfo "PGPASSWORD"        $dbPassword
Set-ProcessEnv $procInfo "PGSSLMODE"         "require"
Set-ProcessEnv $procInfo "PGCONNECT_TIMEOUT" "10"

$proc = New-Object System.Diagnostics.Process
$proc.StartInfo = $procInfo

Write-Host "=================================================================="
Write-Host "2. MENJALANKAN KONEKSI READ-ONLY"
Write-Host "   Query: SELECT current_database(), current_user, version();"
Write-Host "   Timeout Limit: 15 detik"
Write-Host "=================================================================="

$stdoutTask = $null
$stderrTask = $null

try {
    $proc.Start() | Out-Null

    # Pelepasan referensi password dari objek ProcessStartInfo setelah proses aktif
    try {
        Clear-ProcessEnv $procInfo "PGPASSWORD"
    } catch {}
    $dbPassword = $null

    # Memulai pembacaan asynchronous SEBELUM menunggu proses
    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()

    # Tunggu maksimal 15.000 ms (15 detik)
    $processExited = $proc.WaitForExit(15000)

    if (-not $processExited) {
        Write-Host "`n[HASIL] STATUS: TIMEOUT (15 detik terlampaui)"
        try {
            $proc.Kill()
            $proc.WaitForExit(3000) # Batas tegas 3 detik untuk pembersihan proses anak
            Write-Host "Proses psql telah dihentikan secara paksa."
        } catch {
            Write-Host "Peringatan penghentian proses: $_"
        }
    } else {
        # Tangani task I/O dengan aman dan tangkap AggregateException jika terjadi
        $tasksCompleted = $false
        try {
            $tasksCompleted = [System.Threading.Tasks.Task]::WaitAll(@($stdoutTask, $stderrTask), 2000)
        } catch [System.AggregateException] {
            Write-Host "[WARNING] Terjadi kesalahan asinkron pada stream reader: $($_.InnerExceptions.Message -join '; ')"
        } catch {
            Write-Host "[WARNING] Kesalahan pembacaan stream: $_"
        }

        $stdoutText = ""
        $stderrText = ""

        # Hanya akses .Result jika task selesai secara sukses (RanToCompletion)
        if ($stdoutTask -ne $null -and $stdoutTask.Status -eq [System.Threading.Tasks.TaskStatus]::RanToCompletion) {
            $stdoutText = $stdoutTask.Result
        }
        if ($stderrTask -ne $null -and $stderrTask.Status -eq [System.Threading.Tasks.TaskStatus]::RanToCompletion) {
            $stderrText = $stderrTask.Result
        }

        $exitCode = $proc.ExitCode

        if ($exitCode -eq 0) {
            Write-Host "`n[HASIL] STATUS: KONEKSI BERHASIL (Exit Code: 0)"
            Write-Host "Identitas Database Terhubung:"
            Write-Host $stdoutText
        } else {
            Write-Host "`n[HASIL] STATUS: KONEKSI GAGAL (Exit Code: $exitCode)"
            if (-not [string]::IsNullOrWhiteSpace($stderrText)) {
                # Sanitasi output dari potensi bocoran informasi kredensial
                $sanitized = $stderrText -replace '(?i)password(=|\s+)[^\s]+', 'password=***MASKED***'
                Write-Host "Pesan Error Aktual:"
                Write-Host $sanitized
            }
        }
    }
} finally {
    # Pembersihan stream dan process handle secara eksplisit dan terbatas waktu
    if ($proc -ne $null) {
        try {
            if (-not $proc.HasExited) {
                $proc.Kill()
                $proc.WaitForExit(3000)
            }
        } catch {}
        try { if ($proc.StandardOutput -ne $null) { $proc.StandardOutput.Close() } } catch {}
        try { if ($proc.StandardError -ne $null)  { $proc.StandardError.Close() } }  catch {}
        try { $proc.Close() }   catch {}
        try { $proc.Dispose() } catch {}
    }
}
