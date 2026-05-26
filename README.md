# 基于 LangChain 的大模型智能聊天室

本项目是依据课程文档要求实现的完整功能版大模型智能聊天室，涵盖智能对话、多模型管理、私有知识库（RAG）、用户权限管理与系统管理后台。

---

## 一、技术栈

| 层级 | 技术 |
|------|------|
| 后端 | Python 3.10+、FastAPI、LangChain、SQLAlchemy |
| 前端 | React 18、TypeScript、Vite、Tailwind CSS |
| 数据库 | SQLite（关系数据）、ChromaDB（向量数据） |
| 部署 | 后端 Uvicorn、前端 Vite DevServer（内置代理） |

> 注：为了降低部署门槛，生产环境可无缝替换为 PostgreSQL。

---

## 二、项目结构

```
.
├── backend/                 # FastAPI 后端
│   ├── app/
│   │   ├── api/             # RESTful 接口（auth、chat、models、knowledge、admin）
│   │   ├── core/            # 配置、安全（JWT、密码加密）
│   │   ├── models/          # SQLAlchemy 数据模型
│   │   ├── schemas/         # Pydantic 校验模型
│   │   ├── services/        # 业务服务（LLM 调用、知识库 RAG）
│   │   └── main.py          # 应用入口
│   ├── requirements.txt
│   └── .env.example
├── frontend/                # React 前端
│   ├── src/
│   │   ├── pages/           # Chat、Knowledge、Admin、Profile、Login、Register
│   │   ├── components/      # MarkdownRenderer
│   │   ├── services/        # Axios API 封装
│   │   └── types/           # TypeScript 类型
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

---

## 三、快速开始

### 方法一：一键启动（推荐）

项目已配置好快速启动脚本，首次配置完成后，以后只需一行命令即可启动：

**Windows (PowerShell):**
```powershell
./start.ps1
```

**Windows (CMD/Bat):**
```cmd
start.bat
```

**Linux / macOS:**
```bash
chmod +x start.sh
./start.sh
```

启动脚本会自动：
- ✅ 检查依赖环境
- ✅ 释放被占用的端口
- ✅ 启动后端服务 (http://127.0.0.1:8000)
- ✅ 启动前端服务 (http://127.0.0.1:5173)
- ✅ 等待服务就绪后显示访问地址

**启动选项：**
```powershell
# 只启动后端
./start.ps1 -SkipFrontend
start.bat -backend-only
./start.sh --skip-frontend

# 只启动前端
./start.ps1 -SkipBackend
start.bat -frontend-only
./start.sh --skip-backend

# 查看帮助
./start.ps1 -Help
start.bat -help
./start.sh --help
```

### 方法二：手动启动

首次使用请先安装依赖：

#### 3.1 环境准备

- Python 3.10+
- Node.js 18+

#### 3.2 启动后端

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt

# 可选：配置环境变量（模型 API Key）
copy .env.example .env
# 编辑 .env 填入你的 OPENAI_API_KEY 或兼容接口信息

python run.py
```

后端默认运行在 `http://127.0.0.1:8000`。

#### 3.3 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认运行在 `http://127.0.0.1:5173`，并已配置代理自动转发 `/api` 与 `/uploads` 到后端。

---

## 四、默认账号

系统首次启动时会自动初始化：

- **管理员**：`admin` / `admin123`
- 普通用户可自行注册

> 如果环境变量中配置了 `DEFAULT_LLM_API_KEY`，系统还会自动创建一个默认 OpenAI 兼容模型；否则需要管理员在后台手动添加模型配置。

---

## 五、核心功能说明

### 5.1 智能对话交互
- 支持多轮对话与上下文记忆（自动加载最近 20 条历史）
- 流式输出（SSE），首包响应 ≤ 1 秒
- Markdown 渲染：代码高亮、表格、列表等
- 会话管理：新建、删除、切换

### 5.2 多模型管理
- 管理员可在后台添加多个模型配置
- 支持 OpenAI 兼容格式（如 GPT 系列、通义千问、文心一言等）
- 对话页面可一键切换模型
- 模型参数自定义：temperature、max_tokens、top_p

### 5.3 私有知识库（RAG）
- 支持 TXT、PDF、Word、Markdown 等格式上传
- 自动解析、文本分段、向量化存储到 ChromaDB
- 对话时可选择关联知识库，系统会自动检索相关知识片段注入 Prompt
- 支持个人知识库与公开知识库

### 5.4 用户与权限
- JWT Token 认证
- 角色分离：普通用户 / 系统管理员
- 个人中心：修改昵称、邮箱、密码

### 5.5 管理后台
- **数据统计**：用户数、会话数、消息数、知识库数、今日会话
- **用户管理**：查看用户列表、禁用/启用账号
- **模型配置**：新增、编辑、删除、启用/禁用模型

---

## 六、接口文档

启动后端后，访问：

```
http://127.0.0.1:8000/docs
```

可查看自动生成的 Swagger UI 接口文档。

---

## 七、注意事项

1. **API Key 安全**：生产环境请务必通过 `.env` 或密钥管理服务配置 `SECRET_KEY` 与 `DEFAULT_LLM_API_KEY`。
2. **文件上传**：上传的文档会保存在 `backend/uploads` 目录下。
3. **向量数据库**：ChromaDB 数据持久化在 `backend/chroma_db` 目录下。
4. **SQLite 限制**：高并发场景建议迁移到 PostgreSQL，只需修改 `DATABASE_URL` 环境变量即可。

---

## 八、作者

第八组 · 基于 LangChain 的大模型智能聊天室 · 课程实践项目
