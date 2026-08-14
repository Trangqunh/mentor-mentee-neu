# ===========================================================================
# Điền chuỗi kết nối Neon vào file .env
#
# CÁCH DÙNG (chạy trong thư mục backend):
#   powershell -ExecutionPolicy Bypass -File .\scripts\set-neon-url.ps1
#
# Bạn chỉ cần dán MỘT chuỗi kết nối bất kỳ lấy từ Neon Console.
# Script tự tạo ra cả hai biến:
#   DATABASE_URL  — bản qua pooler, thêm connection_limit=5  (dùng lúc chạy)
#   DIRECT_URL    — bản trực tiếp, không pooler              (dùng cho migrate)
#
# Script KHÔNG in mật khẩu ra màn hình và KHÔNG gửi dữ liệu đi đâu.
# ===========================================================================

$ErrorActionPreference = 'Stop'

$envPath = Join-Path $PSScriptRoot '..\.env'
$envPath = [System.IO.Path]::GetFullPath($envPath)

if (-not (Test-Path $envPath)) {
    Write-Host "Khong tim thay file .env tai: $envPath" -ForegroundColor Red
    exit 1
}

Write-Host ''
Write-Host '=====================================================' -ForegroundColor Cyan
Write-Host ' Dien chuoi ket noi Neon vao .env' -ForegroundColor Cyan
Write-Host '=====================================================' -ForegroundColor Cyan
Write-Host ''
Write-Host 'Lay chuoi o: Neon Console -> project -> Connect -> Show password'
Write-Host 'Chuoi co dang: postgresql://user:matkhau@ep-xxx.../neondb?sslmode=require'
Write-Host ''

$raw = Read-Host 'Dan chuoi ket noi vao day roi bam Enter'
$raw = $raw.Trim().Trim('"').Trim("'")

if ([string]::IsNullOrWhiteSpace($raw)) {
    Write-Host 'Ban chua dan gi ca. Da huy.' -ForegroundColor Red
    exit 1
}

if ($raw -notmatch '^postgres(ql)?://') {
    Write-Host 'Chuoi khong hop le: phai bat dau bang postgresql://' -ForegroundColor Red
    exit 1
}

# --- Tách chuỗi thành các phần ---------------------------------------------
$split = $raw -split '\?', 2
$base = $split[0]
$query = if ($split.Count -gt 1) { $split[1] } else { '' }

if ($base -notmatch '^(postgres(?:ql)?://[^@]+@)([^/]+)(/.*)$') {
    Write-Host 'Khong doc duoc cau truc chuoi ket noi. Kiem tra lai xem da copy day du chua.' -ForegroundColor Red
    exit 1
}
$prefix   = $Matches[1]   # postgresql://user:matkhau@
$hostPart = $Matches[2]   # ep-xxx-xxx[-pooler].ap-southeast-1.aws.neon.tech
$dbPart   = $Matches[3]   # /neondb

# --- Dựng hai biến thể tên máy chủ ----------------------------------------
# Bản trực tiếp: bỏ hậu tố -pooler nếu có
$hostDirect = $hostPart -replace '-pooler(?=\.)', ''

# Bản qua pooler: chèn -pooler vào ngay trước dấu chấm đầu tiên
if ($hostDirect -match '^([^.]+)(\..+)$') {
    $hostPooled = $Matches[1] + '-pooler' + $Matches[2]
} else {
    Write-Host 'Ten may chu khong dung dinh dang cua Neon.' -ForegroundColor Red
    exit 1
}

# --- Dựng phần tham số ----------------------------------------------------
$params = @{}
foreach ($kv in ($query -split '&')) {
    if ($kv -match '^([^=]+)=(.*)$') { $params[$Matches[1]] = $Matches[2] }
}
$params.Remove('connection_limit') | Out-Null
if (-not $params.ContainsKey('sslmode')) { $params['sslmode'] = 'require' }

$queryDirect = ($params.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join '&'

# Ban dung luc chay (pg): khai ro sslmode=verify-full. Thu vien pg hien da ngam
# coi 'require' la 'verify-full' va in canh bao ve viec do, khai ro thi hanh vi
# khong doi ma canh bao mat.
# Ban dung cho migrate giu nguyen 'require' vi schema engine cua Prisma khong
# chap nhan verify-full ma khong co file CA.
$paramsPooled = @{}
foreach ($k in $params.Keys) { $paramsPooled[$k] = $params[$k] }
$paramsPooled['sslmode'] = 'verify-full'
$paramsPooled['connection_limit'] = '5'
$queryPooled = ($paramsPooled.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join '&'

$urlDirect = "$prefix$hostDirect$dbPart`?$queryDirect"
$urlPooled = "$prefix$hostPooled$dbPart`?$queryPooled"

# --- Ghi vào .env ---------------------------------------------------------
#
# QUAN TRỌNG: phải khai rõ -Encoding UTF8 khi đọc.
# PowerShell 5.1 mặc định đọc file không có BOM theo bảng mã ANSI của hệ thống,
# nên chữ tiếng Việt bị hiểu sai rồi ghi lại thành mã hóa hai lần. Lỗi này đã
# từng làm hỏng giá trị SEED_ADMIN_NAME trong .env.
$lines = Get-Content $envPath -Encoding UTF8
$done = @{ pooled = $false; direct = $false }

$lines = $lines | ForEach-Object {
    if ($_ -match '^\s*DATABASE_URL\s*=') {
        $done.pooled = $true
        "DATABASE_URL=`"$urlPooled`""
    }
    elseif ($_ -match '^\s*DIRECT_URL\s*=') {
        $done.direct = $true
        "DIRECT_URL=`"$urlDirect`""
    }
    else { $_ }
}

if (-not $done.pooled) { $lines += "DATABASE_URL=`"$urlPooled`"" }
if (-not $done.direct) { $lines += "DIRECT_URL=`"$urlDirect`"" }

# Ghi UTF-8 KHÔNG BOM. `Set-Content -Encoding UTF8` của PowerShell 5.1 thêm BOM,
# mà BOM lại lọt vào giá trị của dòng đầu tiên khi thư viện dotenv đọc file.
[System.IO.File]::WriteAllLines(
    $envPath,
    $lines,
    (New-Object System.Text.UTF8Encoding $false)
)

# --- Báo kết quả, che mật khẩu -------------------------------------------
function Hide-Password([string]$url) {
    return ($url -replace '(postgres(?:ql)?://[^:]+:)[^@]+(@)', '$1********$2')
}

Write-Host ''
Write-Host 'Da ghi vao .env thanh cong:' -ForegroundColor Green
Write-Host ''
Write-Host '  DATABASE_URL = ' -NoNewline; Write-Host (Hide-Password $urlPooled) -ForegroundColor Yellow
Write-Host '  DIRECT_URL   = ' -NoNewline; Write-Host (Hide-Password $urlDirect) -ForegroundColor Yellow
Write-Host ''
Write-Host 'Mat khau da duoc che bang ******** khi in ra day, nhung trong file .env thi day du.'
Write-Host 'File .env da nam trong .gitignore nen khong bi day len GitHub.'
Write-Host ''
