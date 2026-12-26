import { api } from './axios.js';

export async function getCheatSheetApi(notebookId, sourceId = null) {
  const params = sourceId ? { sourceId } : {};
  const { data } = await api.get(`/notebooks/${notebookId}/cheatsheet`, { params });
  return data.cheatSheet;
}

export async function generateCheatSheetApi(notebookId, payload = {}) {
  const { data } = await api.post(`/notebooks/${notebookId}/cheatsheet`, payload, {
    timeout: 90000,
  });
  return data;
}

export async function listFlashcardSetsApi(notebookId) {
  const { data } = await api.get(`/notebooks/${notebookId}/flashcards`);
  return data.sets;
}

export async function generateFlashcardsApi(notebookId, payload = {}) {
  const { data } = await api.post(`/notebooks/${notebookId}/flashcards`, payload, {
    timeout: 90000,
  });
  return data.set;
}

export async function generateQuizApi(notebookId, payload = {}) {
  const { data } = await api.post(`/notebooks/${notebookId}/quiz/generate`, payload, {
    timeout: 90000,
  });
  return data;
}

export async function submitQuizApi(notebookId, payload) {
  const { data } = await api.post(`/notebooks/${notebookId}/quiz/submit`, payload);
  return data;
}

export async function getQuizHistoryApi(notebookId) {
  const { data } = await api.get(`/notebooks/${notebookId}/quiz/history`);
  return data.attempts;
}

export async function getQuizAttemptApi(notebookId, attemptId) {
  const { data } = await api.get(`/notebooks/${notebookId}/quiz/history/${attemptId}`);
  return data.attempt;
}

export async function getWeakAreasApi(notebookId) {
  const { data } = await api.get(`/notebooks/${notebookId}/weak-areas`);
  return data.stats;
}
