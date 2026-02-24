import type { ChatImport, ChatMessage } from "@/types";

// Raw ChatGPT export types (from conversations.json)
interface ChatGPTContent {
  content_type: string;
  parts?: (string | Record<string, unknown>)[];
  text?: string;
}

interface ChatGPTAuthor {
  role: string;
  name?: string | null;
}

interface ChatGPTMessage {
  id: string;
  author: ChatGPTAuthor;
  create_time: number | null;
  content: ChatGPTContent;
  status: string;
  metadata?: Record<string, unknown>;
}

interface ChatGPTNode {
  id: string;
  message: ChatGPTMessage | null;
  parent: string | null;
  children: string[];
}

interface ChatGPTConversation {
  title: string | null;
  create_time: number;
  update_time: number;
  mapping: Record<string, ChatGPTNode>;
  current_node: string;
  conversation_id: string;
}

/**
 * Walk the DAG from current_node up to root, then reverse to get
 * the linear conversation in chronological order.
 */
function walkConversationTree(conv: ChatGPTConversation): ChatMessage[] {
  const messages: ChatMessage[] = [];
  let nodeId: string | null = conv.current_node;

  // Walk from current_node to root via parent pointers
  const chain: ChatGPTNode[] = [];
  while (nodeId) {
    const node: ChatGPTNode | undefined = conv.mapping[nodeId];
    if (!node) break;
    chain.push(node);
    nodeId = node.parent;
  }

  // Reverse to chronological order
  chain.reverse();

  for (const node of chain) {
    if (!node.message) continue;

    const { author, content, create_time } = node.message;
    const role = author.role;

    // Only include user and assistant messages
    if (role !== "user" && role !== "assistant") continue;

    // Extract text content from parts
    let text = "";
    if (content.content_type === "text" && content.parts) {
      text = content.parts
        .filter((part): part is string => typeof part === "string")
        .join("\n")
        .trim();
    } else if (content.content_type === "code" && content.text) {
      text = content.text;
    }

    // Skip empty messages
    if (!text) continue;

    messages.push({
      role: role as "user" | "assistant",
      content: text,
      timestamp: create_time ? new Date(create_time * 1000) : undefined,
    });
  }

  return messages;
}

/**
 * Extract model slug from assistant messages in a conversation.
 */
function extractModel(conv: ChatGPTConversation): string | undefined {
  for (const node of Object.values(conv.mapping)) {
    if (
      node.message?.author.role === "assistant" &&
      node.message.metadata &&
      typeof node.message.metadata.model_slug === "string"
    ) {
      return node.message.metadata.model_slug;
    }
  }
  return undefined;
}

/**
 * Parse a ChatGPT conversations.json array into normalized ChatImport objects.
 */
export function parseChatGPTExport(
  conversations: ChatGPTConversation[]
): ChatImport[] {
  const chats: ChatImport[] = [];

  for (const conv of conversations) {
    const messages = walkConversationTree(conv);

    // Skip empty conversations
    if (messages.length === 0) continue;

    chats.push({
      source: "chatgpt",
      sourceId: conv.conversation_id,
      title: conv.title || "Untitled",
      messages,
      createdAt: new Date(conv.create_time * 1000),
      updatedAt: new Date(conv.update_time * 1000),
      aiModel: extractModel(conv),
      messageCount: messages.length,
    });
  }

  return chats;
}
