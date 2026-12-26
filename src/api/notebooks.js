import { api } from './axios.js';

export async function listNotebooksApi() {
  const { data } = await api.get('/notebooks');
  return data.notebooks;
}

export async function createNotebookApi(payload) {
  const { data } = await api.post('/notebooks', payload);
  return data.notebook;
}

export async function getNotebookApi(notebookId) {
  const { data } = await api.get(`/notebooks/${notebookId}`);
  return data.notebook;
}

export async function updateNotebookApi(notebookId, payload) {
  const { data } = await api.patch(`/notebooks/${notebookId}`, payload);
  return data.notebook;
}

export async function deleteNotebookApi(notebookId) {
  const { data } = await api.delete(`/notebooks/${notebookId}`);
  return data;
}

export async function listSourcesApi(notebookId) {
  const { data } = await api.get(`/notebooks/${notebookId}/sources`);
  return data.sources;
}

export async function uploadPdfSourceApi(notebookId, file, title) {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  const { data } = await api.post(`/notebooks/${notebookId}/sources/pdf`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.source;
}

export async function runImageOcrApi(file) {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await api.post('/ocr', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return data;
}

export async function createTextSourceApi(notebookId, payload) {
  const { data } = await api.post(`/notebooks/${notebookId}/sources/text`, payload);
  return data.source;
}

export async function deleteSourceApi(notebookId, sourceId) {
  const { data } = await api.delete(`/notebooks/${notebookId}/sources/${sourceId}`);
  return data;
}

export async function loadSampleNotebookApi() {
  const { data } = await api.post('/notebooks/sample', {}, { timeout: 90000 });
  return data;
}

export async function getChunkDetailApi(notebookId, chunkId) {
  const { data } = await api.get(`/notebooks/${notebookId}/chunks/${chunkId}`);
  return data.chunk;
}

export async function resolveChunkApi(notebookId, { citation = '', snippet = '' } = {}) {
  const { data } = await api.get(`/notebooks/${notebookId}/chunks/resolve`, {
    params: { citation, snippet: String(snippet || '').slice(0, 300) },
  });
  return data.chunk;
}
