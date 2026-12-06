import { api, resolveApiBaseUrl } from './axios.js';

const API_BASE_URL = resolveApiBaseUrl();

export async function toggleNotebookShareApi(notebookId, isPublic) {
  const { data } = await api.patch(`/notebooks/${notebookId}/share`, { isPublic });
  return data.notebook;
}

export async function getSharedNotebookApi(shareToken) {
  const { data } = await api.get(`/share/${shareToken}`);
  return data;
}

export async function copySharedNotebookApi(shareToken) {
  const { data } = await api.post(`/share/${shareToken}/copy`);
  return data;
}

export async function getDemoWorkspaceApi() {
  const { data } = await api.get('/demo');
  return data;
}

export async function getAdminUsersApi() {
  const { data } = await api.get('/admin/users');
  return data.users;
}

export async function streamDemoChatApi({
  question,
  history,
  onStatus,
  onToken,
  onCitations,
  onDone,
  signal,
}) {
  const response = await fetch(`${API_BASE_URL}/demo/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history }),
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
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) return;
    let parsed;
    try {
      parsed = JSON.parse(dataLines.join('\n'));
    } catch {
      parsed = {};
    }

    if (eventName === 'status') onStatus?.(parsed.message);
    else if (eventName === 'token') onToken?.(parsed.token || '');
    else if (eventName === 'citations') onCitations?.(parsed.citations || []);
    else if (eventName === 'done') onDone?.(parsed);
    else if (eventName === 'error') throw new Error(parsed.message || 'Demo chat error');
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) dispatchEvent(block);
    }
    if (buffer.trim()) dispatchEvent(buffer);
  } finally {
    reader.releaseLock();
  }
}
