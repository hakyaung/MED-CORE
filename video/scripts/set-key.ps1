$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'

Write-Host ''
Write-Host 'OpenAI API 키를 붙여넣고 Enter를 누르세요. (입력한 키는 화면에 보이지 않습니다)' -ForegroundColor Cyan
$sec = Read-Host -AsSecureString 'OPENAI_API_KEY'
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
$key = $key.Trim()

if ($key.Length -lt 20) {
  Write-Host '키가 비어 있거나 너무 짧습니다. 저장하지 않았습니다. 다시 실행해 주세요.' -ForegroundColor Red
  exit 1
}

[IO.File]::WriteAllText($envFile, "OPENAI_API_KEY=$key`n", (New-Object Text.UTF8Encoding $false))
$key = $null

Write-Host ''
Write-Host "저장했습니다: $envFile" -ForegroundColor Green
Write-Host 'Claude 채팅창에 "넣었어"라고 알려 주세요. 이 창은 닫아도 됩니다.'
