import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { adminAPI, modelAPI } from '../services/api'
import type { User, ModelConfig } from '../types'

export default function Admin() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const [stats, setStats] = useState<any>(null)
  const [users, setUsers] = useState<User[]>([])
  const [models, setModels] = useState<ModelConfig[]>([])
  const [activeTab, setActiveTab] = useState<'stats' | 'users' | 'models'>('stats')

  // Model form
  const [showModelForm, setShowModelForm] = useState(false)
  const [editingModel, setEditingModel] = useState<ModelConfig | null>(null)
  const [modelForm, setModelForm] = useState<any>({
    name: '', provider: 'openai', base_url: '', api_key: '', model_id: '', is_default: false, is_active: true, params: {},
  })

  useEffect(() => {
    if (user.role !== 'admin') {
      navigate('/')
      return
    }
    loadStats()
    loadUsers()
    loadModels()
  }, [navigate, user.role])

  const loadStats = async () => {
    const res = await adminAPI.stats()
    setStats(res.data)
  }

  const loadUsers = async () => {
    const res = await adminAPI.users()
    setUsers(res.data)
  }

  const loadModels = async () => {
    const res = await modelAPI.listAdmin()
    setModels(res.data)
  }

  const toggleUserStatus = async (u: User) => {
    await adminAPI.updateUser(u.id, { is_active: !u.is_active })
    loadUsers()
  }

  const saveModel = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = { ...modelForm, params: typeof modelForm.params === 'string' ? JSON.parse(modelForm.params) : modelForm.params }
    if (editingModel) {
      await modelAPI.update(editingModel.id, payload)
    } else {
      await modelAPI.create(payload)
    }
    setShowModelForm(false)
    setEditingModel(null)
    setModelForm({ name: '', provider: 'openai', base_url: '', api_key: '', model_id: '', is_default: false, is_active: true, params: {} })
    loadModels()
  }

  const deleteModel = async (id: number) => {
    if (!confirm('确定删除该模型配置？')) return
    await modelAPI.delete(id)
    loadModels()
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-blue-600 font-semibold hover:underline">← 返回对话</Link>
          <h1 className="text-lg font-bold text-slate-800">管理后台</h1>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto p-6">
        <div className="flex gap-4 mb-6">
          {(['stats', 'users', 'models'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                activeTab === t ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-300'
              }`}
            >
              {t === 'stats' ? '数据统计' : t === 'users' ? '用户管理' : '模型配置'}
            </button>
          ))}
        </div>

        {activeTab === 'stats' && stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: '总用户数', value: stats.total_users },
              { label: '总会话数', value: stats.total_conversations },
              { label: '总消息数', value: stats.total_messages },
              { label: '知识库数', value: stats.total_knowledge_bases },
              { label: '文档总数', value: stats.total_documents },
              { label: '今日会话', value: stats.today_conversations },
            ].map((item) => (
              <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-sm text-slate-500">{item.label}</div>
                <div className="text-2xl font-bold text-slate-800 mt-1">{item.value}</div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'users' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left">ID</th>
                  <th className="px-4 py-3 text-left">用户名</th>
                  <th className="px-4 py-3 text-left">昵称</th>
                  <th className="px-4 py-3 text-left">角色</th>
                  <th className="px-4 py-3 text-left">状态</th>
                  <th className="px-4 py-3 text-left">注册时间</th>
                  <th className="px-4 py-3 text-left">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">{u.id}</td>
                    <td className="px-4 py-3">{u.username}</td>
                    <td className="px-4 py-3">{u.nickname || '-'}</td>
                    <td className="px-4 py-3">{u.role}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {u.is_active ? '正常' : '禁用'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{new Date(u.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleUserStatus(u)}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        {u.is_active ? '禁用' : '启用'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'models' && (
          <div>
            <button
              onClick={() => {
                setEditingModel(null)
                setModelForm({ name: '', provider: 'openai', base_url: '', api_key: '', model_id: '', is_default: false, is_active: true, params: '{}' })
                setShowModelForm(true)
              }}
              className="mb-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg"
            >
              + 添加模型
            </button>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-left">名称</th>
                    <th className="px-4 py-3 text-left">提供商</th>
                    <th className="px-4 py-3 text-left">模型ID</th>
                    <th className="px-4 py-3 text-left">默认</th>
                    <th className="px-4 py-3 text-left">状态</th>
                    <th className="px-4 py-3 text-left">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {models.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">{m.name}</td>
                      <td className="px-4 py-3">{m.provider}</td>
                      <td className="px-4 py-3">{m.model_id}</td>
                      <td className="px-4 py-3">{m.is_default ? '是' : '否'}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded ${m.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {m.is_active ? '启用' : '禁用'}
                        </span>
                      </td>
                      <td className="px-4 py-3 space-x-3">
                        <button
                          onClick={() => {
                            setEditingModel(m)
                            setModelForm({ ...m, params: JSON.stringify(m.params || {}, null, 2) })
                            setShowModelForm(true)
                          }}
                          className="text-xs text-blue-600 hover:underline"
                        >
                          编辑
                        </button>
                        <button onClick={() => deleteModel(m.id)} className="text-xs text-red-600 hover:underline">
                          删除
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showModelForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-4">{editingModel ? '编辑模型' : '添加模型'}</h3>
            <form onSubmit={saveModel} className="space-y-4">
              {[
                { key: 'name', label: '显示名称', type: 'text' },
                { key: 'provider', label: '提供商', type: 'text' },
                { key: 'base_url', label: 'Base URL', type: 'text' },
                { key: 'api_key', label: 'API Key', type: 'text' },
                { key: 'model_id', label: '模型ID', type: 'text' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-sm font-medium text-slate-700">{f.label}</label>
                  <input
                    required
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    value={(modelForm as any)[f.key]}
                    onChange={(e) => setModelForm({ ...modelForm, [f.key]: e.target.value })}
                  />
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-slate-700">参数（JSON）</label>
                <textarea
                  rows={3}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 font-mono text-xs"
                  value={typeof modelForm.params === 'string' ? modelForm.params : JSON.stringify(modelForm.params || {}, null, 2)}
                  onChange={(e) => setModelForm({ ...modelForm, params: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={modelForm.is_default}
                    onChange={(e) => setModelForm({ ...modelForm, is_default: e.target.checked })}
                  />
                  设为默认
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={modelForm.is_active}
                    onChange={(e) => setModelForm({ ...modelForm, is_active: e.target.checked })}
                  />
                  启用
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModelForm(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  取消
                </button>
                <button type="submit" className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
