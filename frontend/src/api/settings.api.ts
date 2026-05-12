import { api } from '../lib/api';
import { Setting, DashboardSummary } from '../types';

export const settingsApi = {
  get: () => api.get<Setting>('/settings'),
  update: (data: Record<string, unknown>) => api.put<Setting>('/settings', data),
  uploadLogo: (formData: FormData) =>
    api.post<Setting>('/settings/logo', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

export const dashboardApi = {
  summary: () => api.get<DashboardSummary>('/dashboard/summary'),
};
