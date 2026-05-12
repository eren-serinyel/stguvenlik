import { api } from '../lib/api';
import { ServiceJob, ServiceJobLog } from '../types';

export const serviceJobsApi = {
  list: (params?: { from?: string; to?: string }) => api.get<ServiceJob[]>('/service-jobs', { params }),
  upcoming: (days = 7) => api.get<ServiceJob[]>('/service-jobs/upcoming', { params: { days } }),
  findById: (id: string) => api.get<ServiceJob>(`/service-jobs/${id}`),
  findByCode: (jobCode: string) => api.get<ServiceJob>(`/service-jobs/by-code/${encodeURIComponent(jobCode)}`),
  addLog: (id: string, note: string) => api.post<ServiceJobLog>(`/service-jobs/${id}/logs`, { note }),
  updateStatus: (id: string, status: ServiceJob['status']) =>
    api.patch<ServiceJob>(`/service-jobs/${id}/status`, { status }),
  consumeMaterials: (id: string) => api.post<ServiceJob>(`/service-jobs/${id}/consume-materials`),
  create: (data: {
    customerId: string;
    quoteId?: string | null;
    description?: string;
    status?: ServiceJob['status'];
    scheduledAt?: string | null;
    startedAt?: string;
    completedAt?: string;
    initialLogNote?: string;
  }) => api.post<ServiceJob>('/service-jobs', data),
  update: (id: string, data: {
    customerId?: string;
    description?: string;
    status?: ServiceJob['status'];
    scheduledAt?: string | null;
    startedAt?: string | null;
    completedAt?: string | null;
  }) => api.patch<ServiceJob>(`/service-jobs/${id}`, data),
  cancel: (id: string) => api.delete<ServiceJob>(`/service-jobs/${id}`),
};
