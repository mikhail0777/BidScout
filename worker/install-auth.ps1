# Run in the repository root on Windows x64. All downloads stay in the ignored workspace.
$ErrorActionPreference = 'Stop'
function Get-VerifiedArchive($Url, $File, $Hash) {
    if (!(Test-Path -LiteralPath $File)) {
        curl.exe --fail --location --silent --show-error $Url -o $File
        if ($LASTEXITCODE) { throw 'Download failed' }
    }
    if ((Get-FileHash -LiteralPath $File).Hash -ne $Hash) { throw "Checksum mismatch for $File" }
}
New-Item -ItemType Directory -Force .audit | Out-Null
if (!(Test-Path .audit/mailpit.exe)) {
    Get-VerifiedArchive 'https://github.com/axllent/mailpit/releases/download/v1.35.1/mailpit-windows-amd64.zip' '.audit/mail.zip' '9d2c3cff5066130b4ec441a6d4e8bc53bc291ad9eaaab640ae120f912d708d27'
    tar.exe -xf .audit/mail.zip -C .audit mailpit.exe
    if ($LASTEXITCODE) { throw 'Mailpit extraction failed' }
}
if (Test-Path .audit/auth.exe) { return }
Get-VerifiedArchive 'https://dl.google.com/go/go1.27.5.windows-amd64.zip' '.audit/go.zip' 'D32FAC0B088B92C35DF5C230FD5E8A71F3B68C5196C5C53DD349CBCB989E1847'
tar.exe -xf .audit/go.zip -C .audit
if ($LASTEXITCODE) { throw 'Go extraction failed' }
if (!(Test-Path .audit/auth)) {
    git clone --depth 1 --branch v2.201.0 https://github.com/supabase/auth.git .audit/auth
    if ($LASTEXITCODE) { throw 'Supabase Auth download failed' }
}
$env:GOPATH="$PWD\.audit\gopath"
$env:GOCACHE="$PWD\.audit\gocache"
$env:CGO_ENABLED='0'
$env:Path="$PWD\.audit\go\bin;$env:Path"
Push-Location .audit/auth
try {
    if ((git rev-parse HEAD) -ne '7912aac23d4258996092ea038c7c7a273df413e9') { throw 'Unexpected Auth revision' }
    # Use the standard Go listener on Windows. SO_REUSEPORT is Unix-only.
    $src='cmd/serve_cmd.go'
    $s=Get-Content $src -Raw
    $s=$s.Replace('"syscall"','').Replace('"golang.org/x/sys/unix"','') -replace '(?s)lc := net.ListenConfig\{.*?listener, err :=','lc := net.ListenConfig{}; listener, err :='
    [IO.File]::WriteAllText((Resolve-Path $src).Path,$s)
    go build -o ../auth.exe .
    if ($LASTEXITCODE) { throw 'Auth build failed' }
} finally { Pop-Location }
