# 大模型智能聊天室 - 快速启动脚本
# 使用方法: 在PowerShell中运行 ./start.ps1

param(
    [switch]$SkipBackend,
    [switch]$SkipFrontend,
    [switch]$Help
)

if ($Help) {
    Write-Host "大模型智能聊天室快速启动脚本" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "用法: .\start.ps1 [选项]"
    Write-Host ""
    Write-Host "选项:"
    Write-Host "  -SkipBackend   跳过启动后端服务"
    Write-Host "  -SkipFrontend  跳过启动前端服务"
    Write-Host "  -Help          显示帮助信息"
    Write-Host ""
    Write-Host "示例:"
    Write-Host "  .\start.ps1                    # 启动前后端"
    Write-Host "  .\start.ps1 -SkipFrontend      # 只启动后端"
    Write-Host "  .\start.ps1 -SkipBackend       # 只启动前端"
    exit 0
}

$ErrorActionPreference = "Stop"

function Write-Info($msg) { Write-Host "[INFO] $msg" -ForegroundColor Cyan }
function Write-Success($msg) { Write-Host "[OK] $msg" -ForegroundColor Green }
function Write-Warning($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Write-Error($msg) { Write-Host "[ERROR] $msg" -ForegroundColor Red }

$backendPort = 8000
$frontendPort = 5173

# 检查端口占用
function Test-PortInUse($port) {
    $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    return $connections -ne $null
}

# 杀死占用端口的进程
function Stop-ProcessOnPort($port) {
    $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    if ($connections) {
        foreach ($conn in $connections) {
            try {
                Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
            } catch {}
        }
    }
}

Clear-Host
Write-Host @"
╔══════════════════════════════════════════════════════════╗
║        基于 LangChain 的大模型智能聊天室                  ║
║                    快速启动脚本                          ║
╚══════════════════════════════════════════════════════════╝
"@ -ForegroundColor Cyan

# 检查后端
if (-not $SkipBackend) {
    Write-Info "检查后端服务..."
    
    if (-not (Test-Path "backend\.venv\Scripts\python.exe")) {
        Write-Warning "未找到Python虚拟环境，请先安装依赖:"
        Write-Host "  cd backend"
        Write-Host "  python -m venv .venv"
        Write-Host "  .venv\Scripts\activate"
        Write-Host "  pip install -r requirements.txt"
        exit 1
    }
    
    if (Test-PortInUse $backendPort) {
        Write-Warning "端口 $backendPort 被占用，尝试释放..."
        Stop-ProcessOnPort $backendPort
        Start-Sleep -Seconds 1
    }
    
    Write-Info "启动后端服务 (http://127.0.0.1:$backendPort)..."
    $backendJob = Start-Job -ScriptBlock {
        Set-Location $using:PWD\backend
        .\.venv\Scripts\python.exe run.py 2>&1
    }
    
    # 等待后端启动
    $maxWait = 30
    $waited = 0
    $backendReady = $false
    while ($waited -lt $maxWait) {
        Start-Sleep -Seconds 1
        $waited++
        try {
            $response = Invoke-WebRequest -Uri "http://127.0.0.1:$backendPort/health" -UseBasicParsing -ErrorAction SilentlyContinue
            if ($response.StatusCode -eq 200) {
                $backendReady = $true
                break
            }
        } catch {}
        
        # 显示进度
        if ($waited % 5 -eq 0) {
            Write-Info "等待后端启动... ($waited/$maxWait 秒)"
        }
    }
    
    if ($backendReady) {
        Write-Success "后端服务已启动: http://127.0.0.1:$backendPort"
        Write-Info "API文档: http://127.0.0.1:$backendPort/docs"
    } else {
        Write-Error "后端服务启动超时，请检查日志"
        Receive-Job $backendJob
        exit 1
    }
}

# 检查前端
if (-not $SkipFrontend) {
    Write-Info "检查前端服务..."
    
    if (-not (Test-Path "frontend\node_modules")) {
        Write-Warning "未找到前端依赖，正在安装..."
        Set-Location frontend
        npm install
        Set-Location ..
    }
    
    if (Test-PortInUse $frontendPort) {
        Write-Warning "端口 $frontendPort 被占用，尝试释放..."
        Stop-ProcessOnPort $frontendPort
        Start-Sleep -Seconds 1
    }
    
    Write-Info "启动前端服务 (http://127.0.0.1:$frontendPort)..."
    $frontendJob = Start-Job -ScriptBlock {
        Set-Location $using:PWD\frontend
        npm run dev 2>&1
    }
    
    # 等待前端启动
    Start-Sleep -Seconds 3
    
    # 检查前端是否成功启动
    $frontendReady = $false
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:$frontendPort" -UseBasicParsing -ErrorAction SilentlyContinue
        $frontendReady = $true
    } catch {
        # 前端可能需要更多时间
        Start-Sleep -Seconds 3
        $frontendReady = $true
    }
    
    if ($frontendReady) {
        Write-Success "前端服务已启动: http://127.0.0.1:$frontendPort"
    }
}

Write-Host ""
Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Green
Write-Success "所有服务已启动成功！"
Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Green
Write-Host ""
Write-Host "🌐 访问地址:" -ForegroundColor Yellow
if (-not $SkipFrontend) {
    Write-Host "   前端界面: http://127.0.0.1:$frontendPort" -ForegroundColor Cyan
}
if (-not $SkipBackend) {
    Write-Host "   后端API:  http://127.0.0.1:$backendPort" -ForegroundColor Cyan
    Write-Host "   API文档:  http://127.0.0.1:$backendPort/docs" -ForegroundColor Cyan
}
Write-Host ""
Write-Host "👤 默认账号:" -ForegroundColor Yellow
Write-Host "   用户名: admin" -ForegroundColor Cyan
Write-Host "   密码:   admin123" -ForegroundColor Cyan
Write-Host ""
Write-Host "⚠️  按 Ctrl+C 停止服务" -ForegroundColor Red
Write-Host ""

# 保持脚本运行
try {
    while ($true) {
        if ($backendJob -and $backendJob.State -eq "Failed") {
            Write-Error "后端服务异常退出:"
            Receive-Job $backendJob
            break
        }
        if ($frontendJob -and $frontendJob.State -eq "Failed") {
            Write-Error "前端服务异常退出:"
            Receive-Job $frontendJob
            break
        }
        Start-Sleep -Seconds 2
    }
} finally {
    Write-Host ""
    Write-Info "正在关闭服务..."
    if ($backendJob) { Stop-Job $backendJob -ErrorAction SilentlyContinue; Remove-Job $backendJob -ErrorAction SilentlyContinue }
    if ($frontendJob) { Stop-Job $frontendJob -ErrorAction SilentlyContinue; Remove-Job $frontendJob -ErrorAction SilentlyContinue }
    Write-Success "服务已关闭"
}
