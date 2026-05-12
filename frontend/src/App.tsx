import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useAuthStore } from './store/auth.store';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import ProductsPage from './pages/products/ProductsPage';
import ProductFormPage from './pages/products/ProductFormPage';
import ProductCategoriesPage from './pages/product-categories/ProductCategoriesPage';
import ExpensesPage from './pages/expenses/ExpensesPage';
import ExpenseFormPage from './pages/expenses/ExpenseFormPage';
import ExpenseCategoriesPage from './pages/expense-categories/ExpenseCategoriesPage';
import ExpenseCategoryDetailPage from './pages/expense-categories/ExpenseCategoryDetailPage';
import CustomersPage from './pages/customers/CustomersPage';
import QuotesPage from './pages/quotes/QuotesPage';
import QuoteCreatePage from './pages/quotes/QuoteCreatePage';
import QuoteDetailPage from './pages/quotes/QuoteDetailPage';
import ServiceJobsPage from './pages/service-jobs/ServiceJobsPage';
import ServiceJobFormPage from './pages/service-jobs/ServiceJobFormPage';
import ServiceJobDetailPage from './pages/service-jobs/ServiceJobDetailPage';
import ServiceJobCalendarPage from './pages/service-jobs/ServiceJobCalendarPage';
import ActivityLogsPage from './pages/activity-logs/ActivityLogsPage';
import SettingsPage from './pages/settings/SettingsPage';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  return token ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster richColors position="top-right" />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <AppLayout />
            </PrivateRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id/edit" element={<ProductFormPage />} />
          <Route path="product-categories" element={<ProductCategoriesPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="expenses/new" element={<ExpenseFormPage />} />
          <Route path="expenses/:id/edit" element={<ExpenseFormPage />} />
          <Route path="expense-categories" element={<ExpenseCategoriesPage />} />
          <Route path="expense-categories/:id" element={<ExpenseCategoryDetailPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="quotes" element={<QuotesPage />} />
          <Route path="quotes/new" element={<QuoteCreatePage />} />
          <Route path="quotes/:id" element={<QuoteDetailPage />} />
          <Route path="quotes/:id/edit" element={<QuoteCreatePage />} />
          <Route path="service-jobs" element={<ServiceJobsPage />} />
          <Route path="service-jobs/calendar" element={<ServiceJobCalendarPage />} />
          <Route path="service-jobs/new" element={<ServiceJobFormPage />} />
          <Route path="service-jobs/:id" element={<ServiceJobDetailPage />} />
          <Route path="service-jobs/:id/edit" element={<ServiceJobFormPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="activity-logs" element={<ActivityLogsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
