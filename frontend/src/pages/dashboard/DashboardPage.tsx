import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  TrendingUp, TrendingDown, FileText, Package, AlertTriangle,
  CheckCircle, Clock, ArrowRight,
} from 'lucide-react';
import { dashboardApi } from '@/api/settings.api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatDate, QUOTE_STATUS_LABELS } from '@/lib/utils';

function StatCard({ title, value, subtitle, icon: Icon, color }: {
  title: string; value: string; subtitle?: string;
  icon: React.ElementType; color: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          <div className={`h-12 w-12 rounded-lg flex items-center justify-center ${color}`}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.summary().then((r) => r.data),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}><CardContent className="p-6"><div className="h-16 bg-gray-100 animate-pulse rounded" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  const d = data!;
  const profitPositive = d.month.netProfit >= 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <span className="text-sm text-muted-foreground">Bu ay • {new Date().toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</span>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Bu Ay Satış"
          value={formatCurrency(d.month.sales)}
          subtitle="Onaylanan teklifler"
          icon={TrendingUp}
          color="bg-green-100 text-green-700"
        />
        <StatCard
          title="Bu Ay Gider"
          value={formatCurrency(d.month.expenses)}
          subtitle="Toplam harcama"
          icon={TrendingDown}
          color="bg-red-100 text-red-700"
        />
        <StatCard
          title="Net Kâr"
          value={formatCurrency(Math.abs(d.month.netProfit))}
          subtitle={profitPositive ? 'Kâr' : 'Zarar'}
          icon={profitPositive ? CheckCircle : AlertTriangle}
          color={profitPositive ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}
        />
        <StatCard
          title="Stok Değeri"
          value={formatCurrency(d.stock.totalValue)}
          subtitle="Ort. satış fiyatına göre"
          icon={Package}
          color="bg-purple-100 text-purple-700"
        />
      </div>

      {/* Quotes Row */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-6 text-center">
            <div className="text-4xl font-bold text-yellow-600">{d.quotes.pending}</div>
            <div className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1">
              <Clock className="h-4 w-4" /> Bekleyen Teklif
            </div>
            <Link to="/quotes?status=DRAFT" className="text-xs text-primary hover:underline mt-2 inline-block">
              Görüntüle →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 text-center">
            <div className="text-4xl font-bold text-green-600">{d.quotes.approvedThisMonth}</div>
            <div className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1">
              <CheckCircle className="h-4 w-4" /> Bu Ay Onaylanan
            </div>
            <Link to="/quotes?status=APPROVED" className="text-xs text-primary hover:underline mt-2 inline-block">
              Görüntüle →
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Low Stock */}
        {d.stock.lowStockProducts.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-orange-500" />
                Düşük Stok Uyarısı
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {d.stock.lowStockProducts.slice(0, 5).map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-sm">
                    <span className="truncate">{p.name}</span>
                    <span className={`font-medium ml-2 ${Number(p.stockQuantity) <= 0 ? 'text-red-600' : 'text-orange-600'}`}>
                      {Number(p.stockQuantity)} {p.unit}
                    </span>
                  </div>
                ))}
              </div>
              <Link to="/products" className="text-xs text-primary hover:underline mt-3 flex items-center gap-1">
                Tüm ürünler <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Recent Quotes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" /> Son Teklifler
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {d.recentQuotes.map((q) => (
                <Link key={q.id} to={`/quotes/${q.id}`} className="flex items-center justify-between hover:bg-gray-50 rounded p-1 -mx-1">
                  <div>
                    <div className="text-sm font-medium">{q.customer.name}</div>
                    <div className="text-xs text-muted-foreground">{q.quoteNo} • {formatDate(q.quoteDate)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium">{formatCurrency(Number(q.grandTotal))}</div>
                    <Badge className="text-xs" variant="outline">
                      {QUOTE_STATUS_LABELS[q.status] || q.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
            <Link to="/quotes" className="text-xs text-primary hover:underline mt-3 flex items-center gap-1">
              Tüm teklifler <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        {/* Recent Expenses */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Son Giderler</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {d.recentExpenses.map((e) => (
                <div key={e.id} className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">
                      {e.expenseCategory.parent?.name ? `${e.expenseCategory.parent.name} › ` : ''}{e.expenseCategory.name}
                    </div>
                    <div className="text-xs text-muted-foreground">{e.description || formatDate(e.expenseDate)}</div>
                  </div>
                  <div className="text-sm font-medium text-red-600">{formatCurrency(Number(e.amount))}</div>
                </div>
              ))}
            </div>
            <Link to="/expenses" className="text-xs text-primary hover:underline mt-3 flex items-center gap-1">
              Tüm giderler <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
