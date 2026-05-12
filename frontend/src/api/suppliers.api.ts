import { api } from '../lib/api';
import { Supplier } from '../types';

export const suppliersApi = {
  list: () => api.get<Supplier[]>('/suppliers'),
  findById: (id: string) => api.get<Supplier>(`/suppliers/${id}`),
  create: (data: Partial<Supplier>) => api.post<Supplier>('/suppliers', data),
  update: (id: string, data: Partial<Supplier>) => api.put<Supplier>(`/suppliers/${id}`, data),
  remove: (id: string) => api.delete(`/suppliers/${id}`),
};
