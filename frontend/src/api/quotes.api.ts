import { api } from '../lib/api';
import { Quote, ServiceJob } from '../types';

export const quotesApi = {
  list: (status?: string) => api.get<Quote[]>('/quotes', { params: status ? { status } : undefined }),
  findById: (id: string) => api.get<Quote>(`/quotes/${id}`),
  create: (data: Record<string, unknown>) => api.post<Quote>('/quotes', data),
  update: (id: string, data: Record<string, unknown>) => api.put<Quote>(`/quotes/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch<Quote>(`/quotes/${id}/status`, { status }),
  approve: (id: string, data: { scheduledAt?: string | null; initialJobNote?: string }) =>
    api.post<{ quote: Quote; serviceJob: ServiceJob }>(`/quotes/${id}/approve`, data),
  convertToJob: (id: string) => api.post<ServiceJob>(`/quotes/${id}/convert-to-job`),
  generatePdf: (id: string) => api.post<{ fileUrl: string; fileName: string }>(`/quotes/${id}/pdf`),
};
