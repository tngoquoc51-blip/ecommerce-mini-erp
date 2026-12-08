# Dong bo bo nguyen tac AI agent tu AGENTS.md (nguon chuan) sang cac file con.
#   .\scripts\sync-agents.ps1           -> tao/cap nhat .github/copilot-instructions.md va .agents/chatgpt-instructions.md
#   .\scripts\sync-agents.ps1 -Check    -> chi kiem tra, bao loi neu file sinh tu dong da cu
param([switch]$Check)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)

$sourcePath = Join-Path $root 'AGENTS.md'
if (-not (Test-Path $sourcePath)) { throw "Khong tim thay AGENTS.md o $root" }
$source = [System.IO.File]::ReadAllText($sourcePath, $utf8).Replace("`r`n", "`n")

# 1) GitHub Copilot: ban sao day du cua AGENTS.md
$copilotHeader = "<!-- TEP TU SINH tu AGENTS.md bang scripts/sync-agents.ps1. KHONG sua tay: hay sua AGENTS.md roi chay lai script. -->`n`n"
$copilot = $copilotHeader + $source

# 2) ChatGPT: chi lay doan nam giua hai moc chatgpt:start / chatgpt:end
$m = [regex]::Match($source, '(?s)<!-- chatgpt:start -->\s*(.*?)\s*<!-- chatgpt:end -->')
if (-not $m.Success) { throw 'AGENTS.md thieu cap moc chatgpt:start / chatgpt:end' }
$core = $m.Groups[1].Value
$chatgpt = "# Dan noi dung ben duoi vao ChatGPT -> Projects -> Instructions (hoac Custom instructions)`n" +
           "# TEP TU SINH tu AGENTS.md bang scripts/sync-agents.ps1. KHONG sua tay.`n" +
           "# Do dai: $($core.Length) ky tu.`n`n" + $core + "`n"

$targets = @(
    @{ Path = Join-Path $root '.github\copilot-instructions.md'; Content = $copilot },
    @{ Path = Join-Path $root '.agents\chatgpt-instructions.md'; Content = $chatgpt }
)

$stale = @()
foreach ($t in $targets) {
    $current = $null
    if (Test-Path $t.Path) { $current = [System.IO.File]::ReadAllText($t.Path, $utf8).Replace("`r`n", "`n") }

    if ($Check) {
        if ($current -ne $t.Content) { $stale += $t.Path }
        continue
    }
    $dir = Split-Path -Parent $t.Path
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
    [System.IO.File]::WriteAllText($t.Path, $t.Content, $utf8)
    Write-Host "Da cap nhat: $($t.Path)"
}

if ($Check) {
    if ($stale.Count -gt 0) {
        $stale | ForEach-Object { Write-Host "CU: $_" }
        Write-Host 'Chay .\scripts\sync-agents.ps1 de dong bo.'
        exit 1
    }
    Write-Host 'OK: cac file da dong bo voi AGENTS.md.'
}
