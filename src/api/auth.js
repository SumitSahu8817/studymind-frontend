import { api } from './axios.js';

export function getApiError(err, fallback = 'Something went wrong. Please try again.') {
  const errorObj = err?.response?.data?.error;
  if (!err?.response) {
    return {
      message:
        'Unable to reach the backend server. Please make sure the server is running or wait a few seconds and retry.',
      code: 'NETWORK_UNREACHABLE',
      status: 0,
    };
  }
  if (!errorObj?.message && err?.response?.status >= 500) {
    return {
      message:
        'Backend server is not responding. Please check that the backend terminal (`npm run dev`) is running.',
      code: 'BACKEND_UNAVAILABLE',
      status: err.response.status,
    };
  }
  return {
    message: errorObj?.message || err?.message || fallback,
    code: errorObj?.code || 'UNKNOWN_ERROR',
    status: err?.response?.status || 0,
  };
}

export async function signupApi(payload) {
  const { data } = await api.post('/auth/signup', payload);
  return data;
}

export async function verifyOtpApi(payload) {
  const { data } = await api.post('/auth/verify-otp', payload);
  return data;
}

export async function resendOtpApi(payload) {
  const { data } = await api.post('/auth/resend-otp', payload);
  return data;
}

export async function loginApi(payload) {
  const { data } = await api.post('/auth/login', payload);
  return data;
}

export async function getMeApi() {
  const { data } = await api.get('/auth/me');
  return data;
}

export async function forgotPasswordApi(payload) {
  const { data } = await api.post('/auth/forgot-password', payload);
  return data;
}

export async function resetPasswordApi(payload) {
  const { data } = await api.post('/auth/reset-password', payload);
  return data;
}

export async function updateOnboardingApi(onboardingDone = true) {
  const { data } = await api.patch('/auth/onboarding', { onboardingDone });
  return data.user;
}
