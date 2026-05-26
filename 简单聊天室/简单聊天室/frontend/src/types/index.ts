export interface User {
  id: number
  username: string
  email?: string
  nickname?: string
  role: 'admin' | 'user'
  is_active: boolean
  avatar?: string
  created_at: string
  default_model_config?: string
}

export interface Conversation {
  id: number
  user_id: number
  title: string
  model_id?: string
  knowledge_base_id?: number
  is_pinned: boolean
  created_at: string
  updated_at?: string
  message_count?: number
}

export interface Message {
  id: number
  conversation_id: number
  role: 'user' | 'assistant' | 'system'
  content: string
  model_id?: string
  tokens?: number
  created_at: string
}

export interface ModelConfig {
  id: number
  name: string
  provider: string
  model_id: string
  is_default: boolean
  is_active: boolean
  params?: Record<string, any>
}

export interface KnowledgeBase {
  id: number
  user_id?: number
  name: string
  description?: string
  is_public: boolean
  created_at: string
  updated_at?: string
  document_count?: number
}

export interface DocumentItem {
  id: number
  knowledge_base_id: number
  filename: string
  file_size: number
  doc_type?: string
  status: string
  chunk_count: number
  created_at: string
}
