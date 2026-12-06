import { api, resolveApiBaseUrl } from './axios.js';

const API_BASE_URL = resolveApiBaseUrl();

export async function getChatHistoryApi(notebookId) {
  const { data } = await api.get(`/notebooks/${notebookId}/chat`);
  return data.messages;
}

export async function clearChatHistoryApi(notebookId) {
  const { data } = await api.delete(`/notebooks/${notebookId}/chat`);
  return data;
}

/**
 * Streams an agentic RAG answer from POST /api/notebooks/:id/chat via SSE.
 */
export async function streamChatApi({
  notebookId,
  question,
  onStatus,
  onToken,
  onCitations,
  onDone,
  signal,
}) {
  const token = localStorage.getItem('studymind-token');

  const response = await fetch(`${API_BASE_URL}/notebooks/${notebookId}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ question }),
    signal,
  });

  if (!response.ok) {
    let errMsg = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      errMsg = errData?.error?.message || errMsg;
    } catch {
      // ignore non-json error
    }
    throw new Error(errMsg);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const dispatchEvent = (rawBlock) => {
    if (!rawBlock.trim()) return;
    let eventName = 'message';
    const dataLines = [];

    for (const line of rawBlock.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = { raw: rawData };
    }

    if (eventName === 'status') onStatus?.(parsed.message);
    else if (eventName === 'token') onToken?.(parsed.token || '');
    else if (eventName === 'citations') onCitations?.(parsed.citations || []);
    else if (eventName === 'done') onDone?.(parsed);
    else if (eventName === 'error') {
      throw new Error(parsed.message || 'Streaming error occurred.');
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        dispatchEvent(block);
      }
    }

    if (buffer.trim()) {
      dispatchEvent(buffer);
    }
  } finally {
    reader.releaseLock();
  }
}
