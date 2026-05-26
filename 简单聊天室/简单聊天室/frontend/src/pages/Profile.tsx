import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authAPI } from '../services/api'

export default function Profile() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const [form, setForm] = useState({
    nickname: user.nickname || '',
    email: user.email || '',
    password: '',
  })
  const [msg, setMsg] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg('')
    try {
      const payload: any = { nickname: form.nickname, email: form.email }
      if (form.password) payload.password = form.password
      const res = await authAPI.updateMe(payload)
      localStorage.setItem('user', JSON.stringify(res.data))
      setMsg('保存成功')
    } catch (err: any) {
      setMsg(err.response?.data?.detail || '保存失败')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-4">
        <Link to="/" className="text-blue-600 font-semibold hover:underline">← 返回对话</Link>
        <h1 className="text-lg font-bold text-slate-800">个人中心</h1>
      </nav>

      <div className="max-w-xl mx-auto p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4">基本信息</h2>
          {msg && (
            <div className={`mb-4 text-sm p-3 rounded ${msg.includes('成功') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
              {msg}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">用户名</label>
              <input disabled value={user.username} className="mt-1 w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">角色</label>
              <input disabled value={user.role === 'admin' ? '管理员' : '普通用户'} className="mt-1 w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">昵称</label>
              <input
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">邮箱</label>
              <input
                type="email"
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">新密码（留空则不修改）</label>
              <input
                type="password"
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div className="pt-2">
              <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                保存修改
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
