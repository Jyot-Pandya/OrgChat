// Unified chat message
export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp?: Date;
}

// Unified chat document shape (matches Mongoose schema)
export interface Chat {
  _id: string;
  source: "chatgpt" | "gemini";
  sourceId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  aiModel?: string;
  category?: string;
  isStarred: boolean;
  tags: string[];
  messageCount: number;
  summary?: string;
}

// What the client sends when importing chats (no _id yet)
export interface ChatImport {
  source: "chatgpt" | "gemini";
  sourceId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  aiModel?: string;
  messageCount: number;
}

// AI provider types
export type AIProviderType = "openai" | "gemini" | "ollama";

export interface AIProviderConfig {
  provider: AIProviderType;
  apiKey?: string;
  model: string;
  endpoint?: string; // for Ollama custom endpoint
}

// Categorization result from AI
export interface CategorizationResult {
  chatId: string;
  category: string;
  confidence?: number;
  summary?: string;
}

// Settings stored in localStorage on client
export interface AppSettings {
  aiProvider: AIProviderConfig;
  categories: string[];
}

export const DEFAULT_CATEGORIES = [
  "Tech",
  "Work",
  "Learning",
  "Creative",
  "Personal",
  "Research",
  "Coding",
  "Writing",
  "Science",
  "Other",
] as const;

// API response wrappers
export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

// Chat filters for the browse page
export interface ChatFilters {
  search?: string;
  category?: string;
  source?: "chatgpt" | "gemini";
  isStarred?: boolean;
  sortBy?: "createdAt" | "updatedAt" | "title" | "messageCount";
  sortOrder?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}
