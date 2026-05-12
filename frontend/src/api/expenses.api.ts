import { api } from '../lib/api';
import { ExpenseCategory, Expense, ExpenseCategoryExpensesResponse } from '../types';

export const expenseCategoriesApi = {
  list: () => api.get<ExpenseCategory[]>('/expense-categories'),
  listFlat: () => api.get<ExpenseCategory[]>('/expense-categories/flat'),
  findById: (id: string) => api.get<ExpenseCategory>(`/expense-categories/${id}`),
  expenses: (id: string, includeChildren: boolean) =>
    api.get<ExpenseCategoryExpensesResponse>(`/expense-categories/${id}/expenses`, {
      params: { includeChildren },
    }),
  create: (data: { name: string; parentId?: string }) => api.post<ExpenseCategory>('/expense-categories', data),
  update: (id: string, data: { name?: string; isActive?: boolean }) => api.put<ExpenseCategory>(`/expense-categories/${id}`, data),
  remove: (id: string) => api.delete(`/expense-categories/${id}`),
};

export const expensesApi = {
  list: (params?: { from?: string; to?: string; categoryId?: string }) =>
    api.get<Expense[]>('/expenses', { params }),
  findById: (id: string) => api.get<Expense>(`/expenses/${id}`),
  create: (data: Record<string, unknown>) => api.post<Expense>('/expenses', data),
  update: (id: string, data: Record<string, unknown>) => api.patch<Expense>(`/expenses/${id}`, data),
  remove: (id: string) => api.delete(`/expenses/${id}`),
};
