import { api } from '../lib/api';
import { ProductCategory } from '../types';

export const productCategoriesApi = {
  list: () => api.get<ProductCategory[]>('/product-categories'),
  create: (data: { name: string; description?: string }) => api.post<ProductCategory>('/product-categories', data),
  update: (id: string, data: Partial<{ name: string; description: string; isActive: boolean }>) =>
    api.put<ProductCategory>(`/product-categories/${id}`, data),
  remove: (id: string) => api.delete(`/product-categories/${id}`),
};
