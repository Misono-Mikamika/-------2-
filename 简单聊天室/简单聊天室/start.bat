rem
@echo on
chcp 65001 >nul
title 大模型智能聊天室 - 快速启动
color 0B

echo.
echo ╔══════════════════════════════════════════════════════════╗
echo ║        基于 LangChain 的大模型智能聊天室                  ║
echo ║                    快速启动脚本                          ║
echo ╚══════════════════════════════════════════════════════════╝
echo.

:: 检查参数
if "%~1"=="-h" goto :help
if "%~1"=="--help" goto :help
if "%~1"=="/help" goto :help

goto :start

:help
echo 用法: start.bat [选项]
echo.
echo 选项:
echo   -backend-only    只启动后端服务
echo   -frontend-only   只启动前端服务
echo   -h, --help       显示帮助信息
echo.
echo 示例:
echo   start.bat                    启动前后端
echo   start.bat -backend-only      只启动后端
echo   start.bat -frontend-only     只启动前端
echo.
pause
exit /b

:start
set BACKEND_ONLY=0
set FRONTEND_ONLY=0

:parse_args
if "%~1"=="-backend-only" set BACKEND_ONLY=1
if "%~1"=="-frontend-only" set FRONTEND_ONLY=1
shift
if not "%~1"=="" goto :parse_args

set BACKEND_PORT=8000
set FRONTEND_PORT=5173

:: 检查后端
if /i "%FRONTEND_ONLY%"=="0" (
    echo [INFO] 检查后端服务...
    
    if not exist "backend\.venv\Scripts\python.exe" (
        echo [ERROR] 未找到Python虚拟环境，请先安装依赖:
        echo   cd backend
        echo   python -m venv .venv
        echo   .venv\Scripts\activate
        echo   pip install -r requirements.txt
        pause
        exit /b 1
    )
    
    echo [INFO] 启动后端服务 (http://127.0.0.1:%BACKEND_PORT%)...
    start "后端服务" cmd /k "cd /d %~dp0backend && .venv\Scripts\python.exe run.py"
    
    echo [INFO] 等待后端启动...
    call :wait_backend
    if %ERRORLEVEL% neq 0 exit /b %ERRORLEVEL%
    
    echo [OK] 后端服务已启动: http://127.0.0.1:%BACKEND_PORT%
    echo [INFO] API文档: http://127.0.0.1:%BACKEND_PORT%/docs
    echo.
)

:: 检查前端
if /i "%BACKEND_ONLY%"=="0" (
    echo [INFO] 检查前端服务...
    
    if not exist "frontend\node_modules" (
        echo [WARN] 未找到前端依赖，正在安装...
        cd frontend
        call npm install
        cd ..
    )
    
    echo [INFO] 启动前端服务 (http://127.0.0.1:%FRONTEND_PORT%)...
    start "前端服务" cmd /k "cd /d %~dp0frontend && npm run dev"
    
    timeout /t 3 /nobreak >nul
    echo [OK] 前端服务已启动: http://127.0.0.1:%FRONTEND_PORT%
    echo.
)

:: 显示成功信息
color 0A
echo ═══════════════════════════════════════════════════════════
echo [OK] 所有服务已启动成功！
echo ═══════════════════════════════════════════════════════════
echo.
echo 访问地址:
if /i "%BACKEND_ONLY%"=="0" (
    echo    前端界面: http://127.0.0.1:%FRONTEND_PORT%
)
if /i "%FRONTEND_ONLY%"=="0" (
    echo    后端API:  http://127.0.0.1:%BACKEND_PORT%
    echo    API文档:  http://127.0.0.1:%BACKEND_PORT%/docs
)
echo.
echo 默认账号:
echo    用户名: admin
echo    密码:   admin123
echo.
echo 关闭服务: 直接关闭对应的命令窗口即可
echo.

:wait_exit
pause >nul
goto :wait_exit

:wait_backend
set /a count=0
:wait_backend_loop
timeout /t 1 /nobreak >nul
set /a count+=1

:: 尝试访问健康检查接口
curl -s http://127.0.0.1:%BACKEND_PORT%/health >nul 2>&1
if errorlevel 1 (
    if %count% lss 30 (
        if %count%==5 echo [INFO] 继续等待后端启动...
        if %count%==15 echo [INFO] 继续等待后端启动...
        goto :wait_backend_loop
    ) else (
        echo [ERROR] 后端服务启动超时
        pause
        exit /b 1
    )
)
goto :eof
