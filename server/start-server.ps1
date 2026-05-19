# 启动后端服务器的PowerShell脚本
Write-Host "Starting backend server..."
$process = Start-Process -FilePath "node.exe" -ArgumentList "index.js" -WorkingDirectory "$(Get-Location)" -NoNewWindow -PassThru
Write-Host "Server started with process ID: $($process.Id)"
Write-Host "Server running on http://localhost:3001"

# 等待一段时间以确保服务器启动
Start-Sleep -Seconds 2

# 检查服务器是否正在运行
Try {
    $response = Invoke-WebRequest -Uri "http://localhost:3001/api/config" -Method GET -TimeoutSec 5
    Write-Host "Server is responsive: $($response.StatusCode)"
} Catch {
    Write-Host "Error: Server is not responsive"
}

Write-Host "Server start script completed."
