import { api } from '../lib/api';
import { Customer } from '../types';

export const customersApi = {
  list: (search?: string) => api.get<Customer[]>('/customers', { params: search ? { search } : undefined }),
  findById: (id: string) => api.get<Customer>(`/customers/${id}`),
  create: (data: Partial<Customer>) => api.post<Customer>('/customers', data),
  update: (id: string, data: Partial<Customer>) => api.put<Customer>(`/customers/${id}`, data),
  remove: (id: string) => api.delete(`/customers/${id}`),
};
