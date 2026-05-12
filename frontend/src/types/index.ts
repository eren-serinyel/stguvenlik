export interface User { id: string; name: string; email: string; isActive: boolean; createdAt: string; }
export interface ProductCategory {
  id: string; name: string; description?: string; isActive: boolean; createdAt: string;
  expenseCategoryId?: string | null;
  expenseCategory?: { id: string; name: string; parent?: { id: string; name: string } | null } | null;
}
export interface Supplier { id: string; name: string; phone?: string; email?: string; address?: string; notes?: string; }
export interface Product {
  id: string; categoryId: string; name: string; brand?: string; model?: string; description?: string;
  purchasePrice: string; minSalePrice: string; averageSalePrice: string;
  stockQuantity: string; unit: string; supplierId?: string; productUrl?: string; notes?: string;
  isActive: boolean; createdAt: string; updatedAt: string;
  category: { id: string; name: string; expenseCategoryId?: string | null };
  supplier?: { id: string; name: string };
}
export interface ExpenseCategory {
  id: string; name: string; parentId?: string; isActive: boolean;
  parent?: { id: string; name: string };
  children?: ExpenseCategory[];
}
export interface ExpenseItem {
  id: string; productId: string; quantity: string; unitPrice: string; totalPrice: string;
  product: { id: string; name: string; brand?: string; model?: string; unit: string; category?: { id: string; name: string; expenseCategoryId?: string | null } };
}
export interface Expense {
  id: string; expenseCategoryId: string; supplierId?: string;
  amount: string; paymentMethod: string; expenseDate: string; description?: string;
  receiptFileUrl?: string; createdByUserId: string; createdAt: string;
  expenseCategory: { id: string; name: string; parent?: { id: string; name: string } };
  supplier?: { id: string; name: string };
  createdBy: { id: string; name: string };
  items: ExpenseItem[];
}
export interface ExpenseCategoryExpensesResponse {
  category: { id: string; name: string; parent?: { id: string; name: string } | null };
  includeChildren: boolean;
  childCategories: Array<{ id: string; name: string; parentId?: string | null }>;
  expenseCount: number;
  totalAmount: string;
  expenses: Expense[];
}
export interface Customer { id: string; name: string; phone?: string; email?: string; address?: string; taxId?: string; notes?: string; createdAt: string; }
export interface QuoteItem {
  id: string; quoteId: string; productId?: string; itemName: string; categoryName?: string;
  description?: string; quantity: string; unit: string;
  unitSalePrice: string; unitCostPrice: string; totalSalePrice: string; totalCostPrice: string; sortOrder: number;
}
export interface Quote {
  id: string; quoteNo: string; customerId: string; status: string;
  quoteDate: string; validUntil?: string;
  subtotal: string; discountAmount: string; laborAmount: string; taxAmount: string;
  grandTotal: string; costTotal: string; profitTotal: string;
  internalNote?: string; customerNote?: string;
  createdByUserId: string; createdAt: string; updatedAt: string;
  customer: { id: string; name: string; phone?: string; email?: string; address?: string };
  createdBy?: { id: string; name: string };
  serviceJob?: { id: string; jobCode: string; status: string; scheduledAt?: string | null };
  items: QuoteItem[];
  pdfs?: { id: string; fileUrl: string; createdAt: string }[];
}
export interface ServiceJobLog {
  id: string;
  serviceJobId: string;
  note: string;
  actionDate: string;
  createdByUserId?: string;
  createdAt: string;
  createdBy?: { id: string; name: string };
}
export interface ServiceJob {
  id: string;
  jobCode: string;
  customerId: string;
  quoteId?: string | null;
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  description?: string;
  scheduledAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  materialsConsumedAt?: string | null;
  materialsConsumedByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: { id: string; name: string; phone?: string; email?: string; address?: string };
  quote?: { id: string; quoteNo: string; quoteDate?: string; grandTotal?: string; laborAmount?: string; status?: string; items?: QuoteItem[] };
  logs?: ServiceJobLog[];
}
export interface ActivityLog {
  id: string;
  actorUserId?: string | null;
  actorName?: string | null;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  message: string;
  metadataJson?: unknown;
  createdAt: string;
}
export interface Setting {
  id: string; companyName?: string; companyPhone?: string; companyAddress?: string;
  companyEmail?: string; logoUrl?: string; defaultValidityDays?: number;
  taxRate?: string | number; defaultWarrantyNote?: string; defaultPaymentNote?: string;
}
export interface DashboardSummary {
  month: { expenses: number; sales: number; netProfit: number };
  quotes: { pending: number; approvedThisMonth: number };
  stock: { totalValue: number; lowStockProducts: Product[] };
  recentExpenses: Expense[];
  recentQuotes: Quote[];
}
