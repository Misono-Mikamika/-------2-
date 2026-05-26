#!/bin/bash

# 大模型智能聊天室 - 快速启动脚�?(Linux/macOS)
# 使用方法: chmod +x start.sh && ./start.sh

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

info() { echo -e "${CYAN}[INFO]${NC} $1"; }
success() { echo -e "${GREEN}[OK]${NC} $1"; }
warning() { echo -e "${YELLOW}[WARN]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 默认配置
BACKEND_PORT=8000
FRONTEND_PORT=5173
SKIP_BACKEND=false
SKIP_FRONTEND=false

# 解析参数
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            echo "大模型智能聊天室快速启动脚�?
            echo ""
            echo "用法: ./start.sh [选项]"
            echo ""
            echo "选项:"
            echo "  --skip-backend    跳过启动后端服务"
            echo "  --skip-frontend   跳过启动前端服务"
            echo "  -h, --help        显示帮助信息"
            echo ""
            echo "示例:"
            echo "  ./start.sh                     # 启动前后�?
            echo "  ./start.sh --skip-backend      # 只启动前�?
            echo "  ./start.sh --skip-frontend     # 只启动后�?
            exit 0
            ;;
        --skip-backend)
            SKIP_BACKEND=true
            shift
            ;;
        --skip-frontend)
            SKIP_FRONTEND=true
            shift
            ;;
        *)
            error "未知参数: $1"
            exit 1
            ;;
    esac
done

clear
echo -e "${CYAN}"
cat << "EOF"
╔══════════════════════════════════════════════════════════╗
�?       基于 LangChain 的大模型智能聊天�?                 �?
�?                   快速启动脚�?                         �?
╚══════════════════════════════════════════════════════════╝
EOF
echo -e "${NC}"

# 检查端口占�?
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# 关闭端口占用
kill_port() {
    local port=$1
    if check_port $port; then
        warning "端口 $port 被占用，尝试释放..."
        lsof -Pi :$port -sTCP:LISTEN -t | xargs kill -9 2>/dev/null || true
        sleep 1
    fi
}

# 启动后端
if [ "$SKIP_BACKEND" = false ]; then
    info "检查后端服�?.."
    
    if [ ! -f "backend/.venv/bin/python" ] && [ ! -f "backend/.venv/Scripts/python" ]; then
        error "未找到Python虚拟环境，请先安装依�?"
        echo "  cd backend"
        echo "  python -m venv .venv"
        echo "  source .venv/bin/activate  # Linux/macOS"
        echo "  pip install -r requirements.txt"
        exit 1
    fi
    
    kill_port $BACKEND_PORT
    
    info "启动后端服务 (http://127.0.0.1:$BACKEND_PORT)..."
    
    # 检测Python路径
    if [ -f "backend/.venv/bin/python" ]; then
        PYTHON="backend/.venv/bin/python"
    else
        PYTHON="backend/.venv/Scripts/python"
    fi
    
    cd backend
    $PYTHON run.py &
    BACKEND_PID=$!
    cd ..
    
    # 等待后端启动
    info "等待后端启动..."
    max_wait=30
    waited=0
    backend_ready=false
    
    while [ $waited -lt $max_wait ]; do
        sleep 1
        waited=$((waited + 1))
        
        if curl -s http://127.0.0.1:$BACKEND_PORT/health >/dev/null 2>&1; then
            backend_ready=true
            break
        fi
        
        if [ $((waited % 5)) -eq 0 ]; then
            info "继续等待后端启动... ($waited/$max_wait �?"
        fi
    done
    
    if [ "$backend_ready" = true ]; then
        success "后端服务已启�? http://127.0.0.1:$BACKEND_PORT"
        info "API文档: http://127.0.0.1:$BACKEND_PORT/docs"
    else
        error "后端服务启动超时"
        kill $BACKEND_PID 2>/dev/null || true
        exit 1
    fi
fi

# 启动前端
if [ "$SKIP_FRONTEND" = false ]; then
    info "检查前端服�?.."
    
    if [ ! -d "frontend/node_modules" ]; then
        warning "未找到前端依赖，正在安装..."
        cd frontend
        npm install
        cd ..
    fi
    
    kill_port $FRONTEND_PORT
    
    info "启动前端服务 (http://127.0.0.1:$FRONTEND_PORT)..."
    cd frontend
    npm run dev &
    FRONTEND_PID=$!
    cd ..
    
    sleep 3
    success "前端服务已启�? http://127.0.0.1:$FRONTEND_PORT"
fi

# 显示成功信息
echo ""
echo -e "${GREEN}══════════════════════════════════════════════════════════�?{NC}"
success "所有服务已启动成功�?
echo -e "${GREEN}══════════════════════════════════════════════════════════�?{NC}"
echo ""
echo -e "${YELLOW}🌐 访问地址:${NC}"
if [ "$SKIP_FRONTEND" = false ]; then
    echo -e "   前端界面: ${CYAN}http://127.0.0.1:$FRONTEND_PORT${NC}"
fi
if [ "$SKIP_BACKEND" = false ]; then
    echo -e "   后端API:  ${CYAN}http://127.0.0.1:$BACKEND_PORT${NC}"
    echo -e "   API文档:  ${CYAN}http://127.0.0.1:$BACKEND_PORT/docs${NC}"
fi
echo ""
echo -e "${YELLOW}👤 默认账号:${NC}"
echo -e "   用户�? ${CYAN}admin${NC}"
echo -e "   密码:   ${CYAN}admin123${NC}"
echo ""
echo -e "${RED}⚠️  �?Ctrl+C 停止服务${NC}"
echo ""

# 捕获退出信�?
cleanup() {
    echo ""
    info "正在关闭服务..."
    if [ -n "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null || true
    fi
    if [ -n "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null || true
    fi
    success "服务已关�?
    exit 0
}

trap cleanup INT TERM

# 保持脚本运行
while true; do
    sleep 2
done
