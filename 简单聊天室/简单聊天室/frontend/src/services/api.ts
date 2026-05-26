import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

export const authAPI = {
  login: (data: { username: string; password: string }) => api.post('/auth/login', data),
  register: (data: { username: string; password: string; email?: string; nickname?: string }) =>
    api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
  updateMe: (data: any) => api.put('/auth/me', data),
}

export const chatAPI = {
  conversations: () => api.get('/chat/conversations'),
  createConversation: (data: any) => api.post('/chat/conversations', data),
  getConversation: (id: number) => api.get(`/chat/conversations/${id}`),
  updateConversation: (id: number, data: any) => api.put(`/chat/conversations/${id}`, data),
  deleteConversation: (id: number) => api.delete(`/chat/conversations/${id}`),
  sendMessage: (data: any) => api.post('/chat/completions', data, { responseType: 'stream' }),
}

export const modelAPI = {
  list: () => api.get('/models'),
  listAdmin: () => api.get('/models/admin'),
  create: (data: any) => api.post('/models/admin', data),
  update: (id: number, data: any) => api.put(`/models/admin/${id}`, data),
  delete: (id: number) => api.delete(`/models/admin/${id}`),
}

export const kbAPI = {
  list: () => api.get('/knowledge'),
  create: (data: any) => api.post('/knowledge', data),
  get: (id: number) => api.get(`/knowledge/${id}`),
  update: (id: number, data: any) => api.put(`/knowledge/${id}`, data),
  delete: (id: number) => api.delete(`/knowledge/${id}`),
  upload: (id: number, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api.post(`/knowledge/${id}/upload`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  deleteDoc: (kbId: number, docId: number) => api.delete(`/knowledge/${kbId}/documents/${docId}`),
}

export const adminAPI = {
  stats: () => api.get('/admin/stats'),
  users: () => api.get('/admin/users'),
  updateUser: (id: number, data: any) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
}
