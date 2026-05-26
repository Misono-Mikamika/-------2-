import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { chatAPI, modelAPI, kbAPI } from '../services/api'
import type { Conversation, Message, ModelConfig, KnowledgeBase } from '../types'
import MarkdownRenderer from '../components/MarkdownRenderer'

export default function Chat() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const token = localStorage.getItem('token')

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConvId, setCurrentConvId] = useState<number | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [models, setModels] = useState<ModelConfig[]>([])
  const [kbs, setKbs] = useState<KnowledgeBase[]>([])
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [selectedKb, setSelectedKb] = useState<number | undefined>(undefined)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    loadConversations()
    loadModels()
    loadKbs()
  }, [navigate, token])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const loadConversations = async () => {
    const res = await chatAPI.conversations()
    setConversations(res.data)
  }

  const loadModels = async () => {
    const res = await modelAPI.list()
    setModels(res.data)
    const def = res.data.find((m: ModelConfig) => m.is_default)
    if (def) setSelectedModel(def.model_id)
    else if (res.data.length) setSelectedModel(res.data[0].model_id)
  }

  const loadKbs = async () => {
    const res = await kbAPI.list()
    setKbs(res.data)
  }

  const selectConversation = async (id: number) => {
    setCurrentConvId(id)
    const res = await chatAPI.getConversation(id)
    setMessages(res.data.messages || [])
    if (res.data.model_id) setSelectedModel(res.data.model_id)
    if (res.data.knowledge_base_id) setSelectedKb(res.data.knowledge_base_id)
    else setSelectedKb(undefined)
  }

  const createConversation = async () => {
    const res = await chatAPI.createConversation({ title: '新对话', model_id: selectedModel, knowledge_base_id: selectedKb })
    setConversations([res.data, ...conversations])
    setCurrentConvId(res.data.id)
    setMessages([])
  }

  const deleteConversation = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('确定删除该会话？')) return
    await chatAPI.deleteConversation(id)
    if (currentConvId === id) {
      setCurrentConvId(null)
      setMessages([])
    }
    loadConversations()
  }

  const handleStopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setLoading(false)
  }, [])

  const handleSend = async () => {
    if (!input.trim() || loading) return
    const content = input.trim()
    setInput('')
    setLoading(true)

    let convId = currentConvId
    if (!convId) {
      const res = await chatAPI.createConversation({ title: content.slice(0, 20), model_id: selectedModel, knowledge_base_id: selectedKb })
      convId = res.data.id
      setConversations((prev) => [res.data, ...prev])
      setCurrentConvId(convId)
    }

    setMessages((prev) => [...prev, { id: Date.now(), conversation_id: convId!, role: 'user', content, created_at: new Date().toISOString() }])

    const abortController = new AbortController()
    abortControllerRef.current = abortController

    try {
      const resp = await fetch('/api/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversation_id: convId,
          message: content,
          model_id: selectedModel,
          knowledge_base_id: selectedKb,
          stream: true,
        }),
        signal: abortController.signal,
      })

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ detail: '请求失败' }))
        setMessages((prev) => [...prev, {
          id: Date.now() + 1, conversation_id: convId!, role: 'assistant',
          content: `[错误] ${err.detail || '服务器异常'}`, created_at: new Date().toISOString(),
        }])
        setLoading(false)
        return
      }

      const reader = resp.body!.getReader()
      const decoder = new TextDecoder('utf-8')
      let assistantContent = ''
      let buffer = ''
      const assistantMsgId = Date.now() + 1
      setMessages((prev) => [...prev, { id: assistantMsgId, conversation_id: convId!, role: 'assistant', content: '', created_at: new Date().toISOString() }])

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.trim()) continue
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6)
            if (dataStr === '[DONE]') continue
            try {
              const data = JSON.parse(dataStr)
              if (data.done) continue
              if (data.content) {
                assistantContent += data.content
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantMsgId ? { ...m, content: assistantContent } : m))
                )
              }
            } catch {
              // incomplete JSON, skip
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return
    } finally {
      abortControllerRef.current = null
      setLoading(false)
      loadConversations()
    }
  }

  const logout = () => {
    localStorage.clear()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-700">会话列表</h2>
            <Link to="/profile" className="text-xs text-blue-600 hover:underline">{user.nickname || user.username}</Link>
          </div>
          <button
            onClick={createConversation}
            className="mt-3 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            + 新建对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => selectConversation(c.id)}
              className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm transition ${
                currentConvId === c.id ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'hover:bg-slate-100'
              }`}
            >
              <span className="truncate flex-1">{c.title}</span>
              <button
                onClick={(e) => deleteConversation(c.id, e)}
                className="ml-2 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition"
                title="删除"
              >
                ×
              </button>
            </div>
          ))}
          {conversations.length === 0 && <div className="text-center text-slate-400 text-sm py-8">暂无会话</div>}
        </div>
        <div className="p-4 border-t border-slate-200 space-y-2">
          {user.role === 'admin' && (
            <Link to="/admin" className="block text-center text-sm text-slate-600 hover:text-blue-600">
              管理后台
            </Link>
          )}
          <Link to="/knowledge" className="block text-center text-sm text-slate-600 hover:text-blue-600">
            知识库
          </Link>
          <button onClick={logout} className="w-full text-center text-sm text-red-600 hover:text-red-700">
            退出登录
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500">当前模型：</span>
            <select
              className="text-sm border border-slate-300 rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
            >
              {models.map((m) => (
                <option key={m.id} value={m.model_id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500">知识库：</span>
            <select
              className="text-sm border border-slate-300 rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500"
              value={selectedKb || ''}
              onChange={(e) => setSelectedKb(e.target.value ? Number(e.target.value) : undefined)}
            >
              <option value="">不使用</option>
              {kbs.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-slate-400">
              <div className="text-4xl mb-3">🤖</div>
              <div className="text-lg font-medium">大模型智能聊天室</div>
              <div className="text-sm mt-1">发送消息开始对话，支持 Markdown 与流式输出</div>
            </div>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-3xl px-4 py-3 rounded-2xl text-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-sm'
                }`}
              >
                {msg.role === 'assistant' ? <MarkdownRenderer content={msg.content} /> : <div className="whitespace-pre-wrap">{msg.content}</div>}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-bl-none shadow-sm text-sm text-slate-500">
                思考中…
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 bg-white border-t border-slate-200">
          <div className="max-w-4xl mx-auto flex items-end gap-2">
            <textarea
              rows={1}
              className="flex-1 resize-none border border-slate-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none max-h-40"
              placeholder="输入消息，Ctrl + Enter 发送"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.ctrlKey && e.key === 'Enter') {
                  handleSend()
                }
              }}
            />
            {loading ? (
              <button
                onClick={handleStopGeneration}
                className="px-5 py-3 bg-red-500 hover:bg-red-600 text-white font-medium rounded-xl transition"
              >
                停止
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-medium rounded-xl transition"
              >
                发送
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
