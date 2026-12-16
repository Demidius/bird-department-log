# PowerShell 7, Windows x64. No saved rclone config.
# The executable is checked against Microsoft's Rclone.Rclone 1.73.2 x64 manifest.
[CmdletBinding()]
param([switch]$SelfTest)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function ConvertFrom-ZooDriveResponse([string[]]$Lines) {
    $blobs = @($Lines | Where-Object { $_ -match '^[A-Za-z0-9+/]{20,}$' })
    if ($blobs.Count -ne 1) { throw 'Unexpected authorization response' }
    $blob = $blobs[0]
    $padded = $blob.PadRight($blob.Length + ((4 - $blob.Length % 4) % 4), '=')
    $response = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($padded)) | ConvertFrom-Json
    $oauth = $response.token | ConvertFrom-Json
    if (!$oauth.refresh_token -or !$oauth.access_token -or $oauth.token_type -ne 'Bearer') {
        throw 'Missing refresh token'
    }
    return ($oauth | ConvertTo-Json -Compress)
}

function New-ZooDriveConfig($Client) {
    if ($Client.project_id -cne 'zoojournal-backups' -or
        $Client.client_id -cnotmatch '^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$' -or
        $Client.client_secret -cnotmatch '^[a-zA-Z0-9_-]{10,256}$') {
        throw 'Use the downloaded desktop client for zoojournal-backups'
    }
    # Only public parameters go into process arguments.
    $options = @{scope='drive.file'; client_id=$Client.client_id} | ConvertTo-Json -Compress
    return [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($options)).TrimEnd('=')
}

function New-ZooDriveSecret($Client, $OAuth) {
    return (@{client_id=$Client.client_id; client_secret=$Client.client_secret;
              refresh_token=$OAuth.refresh_token} | ConvertTo-Json -Compress)
}

function New-ZooClipboardData([string]$Value) {
    $payload = [System.Windows.Forms.DataObject]::new()
    $payload.SetText($Value,[System.Windows.Forms.TextDataFormat]::UnicodeText)
    foreach ($flag in @('CanIncludeInClipboardHistory','CanUploadToCloudClipboard','ExcludeClipboardContentFromMonitorProcessing')) {
        $payload.SetData($flag, $false, [IO.MemoryStream]::new([byte[]]@(0,0,0,0)))
    }
    return $payload
}

function Show-ZooDriveTransfer([string]$Value, [switch]$TestOnly) {
    $labels = switch ([Globalization.CultureInfo]::CurrentUICulture.TwoLetterISOLanguageName) {
        'pl' { @('Kopiuj klucz','Zapisano','Wklej w GitHub do pola Value (Ctrl+V), kliknij Add secret i zamknij to okno.','Skopiowano. Po 2 min lub po zrobieniu zrzutu ekranu skopiuj ponownie.','Kliknij „Kopiuj klucz”. Okno zamknie się po 15 min.','Nie udało się skopiować. Spróbuj ponownie.') }
        'en' { @('Copy key','Saved','Paste into Value on GitHub (Ctrl+V), click Add secret and close this window.','Copied. Copy again after 2 minutes or if you take a screenshot.','Click Copy key. This window closes after 15 minutes.','Could not copy. Try again.') }
        default { @('Скопировать ключ','Сохранил','На GitHub вставь ключ в Value (Ctrl+V), нажми Add secret и закрой это окно.','Скопировано. Через 2 минуты или после скриншота скопируй ещё раз.','Нажми «Скопировать ключ». Окно закроется через 15 минут.','Не удалось скопировать. Попробуй ещё раз.') }
    }
    $form = [System.Windows.Forms.Form]::new()
    $timer = [System.Windows.Forms.Timer]::new()
    $state = @{until=$null; end=[DateTime]::UtcNow.AddMinutes(15)}
    $clear = {
        if ($null -ne $state.until) {
            if ([System.Windows.Forms.Clipboard]::GetText() -ceq $Value) {
                [System.Windows.Forms.Clipboard]::Clear()
            }
            $state.until = $null
        }
    }
    try {
        $form.Text = 'ZooJournal Backups | GitHub - DRIVE_TOKEN'
        $form.StartPosition = 'CenterScreen'
        $form.FormBorderStyle = 'FixedDialog'
        $form.MaximizeBox = $false
        $form.Font = [Drawing.Font]::new('Segoe UI',[single]11)
        $form.ClientSize = [Drawing.Size]::new(548,220)
        $info = [System.Windows.Forms.Label]::new()
        $info.SetBounds(18,14,512,57)
        $info.Text = $labels[2]
        $status = [System.Windows.Forms.Label]::new()
        $status.SetBounds(18,74,512,68)
        $status.Text = $labels[4]
        $copy = [System.Windows.Forms.Button]::new()
        $copy.SetBounds(18,154,260,46)
        $copy.Text = $labels[0]
        $done = [System.Windows.Forms.Button]::new()
        $done.SetBounds(292,154,238,46)
        $done.Text = $labels[1]
        $form.Controls.AddRange(@($info,$status,$copy,$done))
        $form.AcceptButton = $copy
        $done.Add_Click({$form.Close()})
        $copy.Add_Click({
            try {
                $payload = New-ZooClipboardData $Value
                [System.Windows.Forms.Clipboard]::SetDataObject($payload,$true,10,100)
                $state.until = [DateTime]::UtcNow.AddMinutes(2)
                if ([System.Windows.Forms.Clipboard]::GetText() -cne $Value) { throw 'Copy failed' }
                $status.ForeColor = [Drawing.Color]::DarkGreen
                $status.Text = $labels[3]
            } catch {
                $status.ForeColor = [Drawing.Color]::DarkRed
                $status.Text = $labels[5]
            }
        })
        $timer.Interval = 1000
        $timer.Add_Tick({
            if ([DateTime]::UtcNow -ge $state.end) { $form.Close(); return }
            if ($null -ne $state.until -and [DateTime]::UtcNow -ge $state.until) {
                try { & $clear } catch { return }
                $status.ForeColor = [Drawing.Color]::Black
                $status.Text = $labels[4]
            }
        })
        if ($TestOnly) {
            $mock = New-ZooClipboardData $Value
            if ($mock.GetText() -cne $Value -or $labels.Count -ne 6 -or $form.Controls.Count -ne 4) {
                throw 'Clipboard form test failed'
            }
            return
        }
        $form.Add_Shown({$form.Activate(); $copy.PerformClick()})
        $timer.Start()
        $null = $form.ShowDialog()
    } finally {
        $timer.Dispose()
        $form.Dispose()
        try { & $clear } catch { Write-Host 'Please clear the clipboard manually.' }
    }
}

if ($SelfTest) {
    Add-Type -AssemblyName System.Windows.Forms
    Show-ZooDriveTransfer 'dummy-test-data' -TestOnly
    $sample = @{token='{"access_token":"sample","refresh_token":"sample2","token_type":"Bearer"}'} | ConvertTo-Json -Compress
    $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($sample)).TrimEnd('=')
    $result = ConvertFrom-ZooDriveResponse @('Paste the following into your remote machine --->',$encoded,'<---End paste')
    if (($result | ConvertFrom-Json).refresh_token -ne 'sample2') {throw 'Token test failed'}
    $invalid = $false
    try { $null = ConvertFrom-ZooDriveResponse @('invalid') } catch { $invalid = $true }
    if (!$invalid) { throw 'Invalid response accepted' }
    $client = @{project_id='zoojournal-backups';client_id='123-demo.apps.googleusercontent.com';client_secret='test_only_0000'}
    $argScope = New-ZooDriveConfig $client
    $decoded = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($argScope.PadRight($argScope.Length + ((4 - $argScope.Length % 4) % 4),'=')))
    if ($decoded.Contains($client.client_secret) -or ($decoded | ConvertFrom-Json).scope -ne 'drive.file') {throw 'Scope test failed'}
    $bundle = New-ZooDriveSecret $client ($result | ConvertFrom-Json)
    if (($bundle | ConvertFrom-Json).refresh_token -ne 'sample2' -or $bundle.Contains('access_token')) {throw 'Bundle failed'}
    $client.project_id = 'other'
    $invalid = $false
    try { $null = New-ZooDriveConfig $client } catch { $invalid = $true }
    if (!$invalid) { throw 'Wrong project accepted' }
    Write-Output 'Offline tests passed'
    return
}

$dir = Join-Path ([IO.Path]::GetTempPath()) ('ZooJournal-' + [Guid]::NewGuid().ToString('N'))
$zip = Join-Path $dir 'rclone.zip'
$exe = Join-Path $dir 'rclone.exe'
$stage = 'download'
try {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $null = New-Item -ItemType Directory -Path $dir
    Write-Host 'ZooJournal | Google Drive' -ForegroundColor Cyan
    $stage = 'selecting the ZooJournal desktop OAuth JSON'
    $picker = [System.Windows.Forms.OpenFileDialog]::new()
    $picker.Title = 'ZooJournal Backups - select the desktop client JSON from Google Cloud'
    $picker.InitialDirectory = Join-Path $env:USERPROFILE 'Downloads'
    $picker.Filter = 'Google OAuth client (*.json)|*.json'
    if ($picker.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) {return}
    $client = ([IO.File]::ReadAllText($picker.FileName) | ConvertFrom-Json).installed
    $argScope = New-ZooDriveConfig $client
    $stage = 'download'
    Write-Host 'Downloading the official portable rclone package...'
    $url = 'https://github.com/rclone/rclone/releases/download/v1.73.2/rclone-v1.73.2-windows-amd64.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip -TimeoutSec 120
    $stage = 'package verification'
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne 'B77A72EAB9692F9032DAC89D7E13E07CE4747ACD9AE402168CC8FE306DE1138E') {
        throw 'Bad rclone checksum'
    }
    $archive = [IO.Compression.ZipFile]::OpenRead($zip)
    try {
        $entry = $archive.GetEntry('rclone-v1.73.2-windows-amd64/rclone.exe')
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$exe)
    } finally { $archive.Dispose() }
    $stage = 'Google authorization'
    Write-Host 'Choose the ZooJournal account and allow access to files used by ZooJournal Backups.'
    $proc = [Diagnostics.ProcessStartInfo]::new()
    $proc.FileName = $exe
    $proc.UseShellExecute = $false
    $proc.CreateNoWindow = $true
    $proc.RedirectStandardOutput = $true
    $proc.RedirectStandardError = $true
    foreach ($key in @($proc.Environment.Keys)) {
        if ($key -like 'RCLONE_*') { $null = $proc.Environment.Remove($key) }
    }
    $proc.Environment['RCLONE_DRIVE_CLIENT_SECRET'] = $client.client_secret
    foreach ($item in @('authorize','drive',$argScope,'--config','NUL','--log-level','ERROR')) {
        $proc.ArgumentList.Add($item)
    }
    $job = [Diagnostics.Process]::Start($proc)
    $response = $job.StandardOutput.ReadToEndAsync()
    $errors = $job.StandardError.ReadToEndAsync()
    if (!$job.WaitForExit(300000)) { $job.Kill(); throw 'Authorization timed out' }
    if ($job.ExitCode -ne 0) {throw 'Authorization failed'}
    $out = $response.Result -split '\r?\n'
    $oauth = ConvertFrom-ZooDriveResponse $out | ConvertFrom-Json
    $token = New-ZooDriveSecret $client $oauth
    $stage = 'clipboard'
    Show-ZooDriveTransfer $token
} catch {
    Write-Host "Stopped at $stage. No details shown to protect your account." -ForegroundColor Yellow
    $null = Read-Host 'Press Enter to close'
} finally {
    $token = $out = $oauth = $client = $proc = $response = $errors = $job = $null
    foreach ($file in @($exe,$zip)) {
        if (Test-Path -LiteralPath $file -PathType Leaf) {Remove-Item -LiteralPath $file -Force}
    }
    if (Test-Path -LiteralPath $dir -PathType Container) {[IO.Directory]::Delete($dir)}
}
