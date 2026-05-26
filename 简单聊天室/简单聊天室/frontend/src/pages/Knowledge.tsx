import { useEffect, useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { kbAPI } from '../services/api'
import type { KnowledgeBase, DocumentItem } from '../types'

export default function Knowledge() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const [kbs, setKbs] = useState<KnowledgeBase[]>([])
  const [selectedKb, setSelectedKb] = useState<KnowledgeBase | null>(null)
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', is_public: false })
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    loadKbs()
  }, [navigate, token])

  const loadKbs = async () => {
    const res = await kbAPI.list()
    setKbs(res.data)
  }

  const selectKb = async (kb: KnowledgeBase) => {
    setSelectedKb(kb)
    const res = await kbAPI.get(kb.id)
    setDocs(res.data.documents || [])
  }

  const createKb = async (e: React.FormEvent) => {
    e.preventDefault()
    await kbAPI.create(form)
    setShowCreate(false)
    setForm({ name: '', description: '', is_public: false })
    loadKbs()
  }

  const deleteKb = async (id: number) => {
    if (!confirm('确定删除该知识库？所属文档也会被删除。')) return
    await kbAPI.delete(id)
    if (selectedKb?.id === id) setSelectedKb(null)
    loadKbs()
  }

  const uploadFile = async (file: File) => {
    if (!selectedKb) return
    await kbAPI.upload(selectedKb.id, file)
    selectKb(selectedKb)
  }

  const deleteDoc = async (docId: number) => {
    if (!selectedKb) return
    if (!confirm('确定删除该文档？')) return
    await kbAPI.deleteDoc(selectedKb.id, docId)
    selectKb(selectedKb)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-blue-600 font-semibold hover:underline">← 返回对话</Link>
          <h1 className="text-lg font-bold text-slate-800">知识库管理</h1>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg"
        >
          + 新建知识库
        </button>
      </nav>

      <div className="max-w-6xl mx-auto p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* KB List */}
        <div className="md:col-span-1 space-y-3">
          {kbs.map((kb) => (
            <div
              key={kb.id}
              onClick={() => selectKb(kb)}
              className={`p-4 rounded-xl border cursor-pointer transition ${
                selectedKb?.id === kb.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-medium text-slate-800">{kb.name}</div>
                {kb.is_public && <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">公开</span>}
              </div>
              <div className="text-xs text-slate-500 mt-1">{kb.description || '暂无描述'}</div>
              <div className="text-xs text-slate-400 mt-2">文档数：{kb.document_count || 0}</div>
            </div>
          ))}
          {kbs.length === 0 && <div className="text-center text-slate-400 py-8">暂无知识库</div>}
        </div>

        {/* KB Detail */}
        <div className="md:col-span-2">
          {selectedKb ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">{selectedKb.name}</h2>
                  <p className="text-sm text-slate-500">{selectedKb.description || '暂无描述'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg"
                  >
                    上传文档
                  </button>
                  <button
                    onClick={() => deleteKb(selectedKb.id)}
                    className="px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 text-sm rounded-lg"
                  >
                    删除知识库
                  </button>
                </div>
              </div>

              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept=".txt,.md,.pdf,.docx"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) uploadFile(file)
                  e.currentTarget.value = ''
                }}
              />

              <div className="space-y-2">
                {docs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-3 border border-slate-100 rounded-lg bg-slate-50">
                    <div>
                      <div className="text-sm font-medium text-slate-700">{d.filename}</div>
                      <div className="text-xs text-slate-500">
                        {(d.file_size / 1024).toFixed(1)} KB · 状态：
                        <span
                          className={`${
                            d.status === 'completed'
                              ? 'text-green-600'
                              : d.status === 'error'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {d.status === 'completed' ? '已完成' : d.status === 'error' ? '失败' : '处理中'}
                        </span>
                        {d.status === 'completed' && <span className="ml-2 text-slate-400">片段数：{d.chunk_count}</span>}
                      </div>
                    </div>
                    <button onClick={() => deleteDoc(d.id)} className="text-sm text-red-600 hover:underline">
                      删除
                    </button>
                  </div>
                ))}
                {docs.length === 0 && <div className="text-center text-slate-400 py-6">暂无文档，请上传</div>}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-400">
              选择一个知识库查看详情
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">新建知识库</h3>
            <form onSubmit={createKb} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">名称</label>
                <input
                  required
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">描述</label>
                <input
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="is_public"
                  type="checkbox"
                  checked={form.is_public}
                  onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
                />
                <label htmlFor="is_public" className="text-sm text-slate-700">
                  设为公开知识库
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  取消
                </button>
                <button type="submit" className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                  创建
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
