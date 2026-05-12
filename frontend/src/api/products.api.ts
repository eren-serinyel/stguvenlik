import { api } from '../lib/api';
import { Product } from '../types';

export const productsApi = {
  list: (params?: { categoryId?: string; isActive?: boolean; search?: string }) =>
    api.get<Product[]>('/products', { params }),
  findById: (id: string) => api.get<Product>(`/products/${id}`),
  create: (data: Record<string, unknown>) => api.post<Product>('/products', data),
  update: (id: string, data: Record<string, unknown>) => api.put<Product>(`/products/${id}`, data),
  remove: (id: string) => api.delete(`/products/${id}`),
};
