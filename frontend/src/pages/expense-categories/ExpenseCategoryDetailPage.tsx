import { Fragment } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Receipt, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { expenseCategoriesApi, expensesApi } from '@/api/expenses.api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatDate, PAYMENT_METHOD_LABELS } from '@/lib/utils';

export default function ExpenseCategoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: categoryMeta, isLoading: isMetaLoading } = useQuery({
    queryKey: ['expense-category-meta', id],
    queryFn: () => expenseCategoriesApi.findById(id!).then((r) => r.data),
    enabled: !!id,
  });

  const includeChildren = Boolean(categoryMeta && !categoryMeta.parentId);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['expense-category-expenses', id, includeChildren],
    queryFn: () => expenseCategoriesApi.expenses(id!, includeChildren).then((r) => r.data),
    enabled: !!id,
  });

  const remove = useMutation({
    mutationFn: (expenseId: string) => expensesApi.remove(expenseId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['expense-category-expenses', id] });
      toast.success('Gider silindi');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Silme işlemi başarısız');
    },
  });

  if (isMetaLoading || isLoading) return <div className="p-8 text-muted-foreground">Yükleniyor...</div>;
  if (isError) {
    return (
      <div className="p-8 text-muted-foreground space-y-3">
        <p>Kategori detayları yüklenemedi.</p>
        <p className="text-xs">{(error as { message?: string })?.message || 'Bilinmeyen hata'}</p>
      </div>
    );
  }
  if (!categoryMeta || !data) return <div className="p-8 text-muted-foreground">Kategori bulunamadı</div>;

  const category = data.category;
  const expenses = data.expenses;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/expense-categories')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{category.name}</h1>
          <div className="text-sm text-muted-foreground">
            {category.parent ? `Üst Kategori: ${category.parent.name}` : 'Üst Kategori: -'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Toplam Gider</div>
            <div className="text-2xl font-bold">{formatCurrency(Number(data.totalAmount))}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Kayıt Sayısı</div>
            <div className="text-2xl font-bold">{data.expenseCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Kapsam</div>
            <div className="text-sm font-medium mt-1">
              {data.includeChildren ? 'Alt kategoriler dahil' : 'Yalnızca seçili kategori'}
            </div>
          </CardContent>
        </Card>
      </div>

      {data.includeChildren && data.childCategories.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Alt kategoriler dahil</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <ul className="space-y-1 text-sm">
              {data.childCategories.map((child) => (
                <li key={child.id} className="text-muted-foreground">- {child.name}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="h-4 w-4" /> Gider Geçmişi
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {expenses.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Bu kategori altında gider yok.
              <div className="mt-3">
                <Button asChild size="sm"><Link to="/expenses/new">Gider Ekle</Link></Button>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tarih</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Açıklama</TableHead>
                  <TableHead>Ödeme</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                  <TableHead className="text-right">İşlem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <Fragment key={expense.id}>
                    <TableRow>
                      <TableCell className="text-sm">{formatDate(expense.expenseDate)}</TableCell>
                      <TableCell className="text-sm">
                        {expense.expenseCategory?.parent ? (
                          <span className="text-muted-foreground">
                            {expense.expenseCategory.parent.name} <ChevronRight className="inline h-3 w-3" /> {expense.expenseCategory.name}
                          </span>
                        ) : (
                          <span>{expense.expenseCategory?.name}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{expense.description || '-'}</TableCell>
                      <TableCell className="text-sm">
                        <Badge variant="secondary" className="text-xs">
                          {PAYMENT_METHOD_LABELS[expense.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] || expense.paymentMethod}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(Number(expense.amount))}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => {
                            if (confirm('Bu gider silinsin mi? (Stok hareketleri geri alınır)')) remove.mutate(expense.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                    {expense.items.length > 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="bg-muted/30">
                          <div className="text-xs font-medium mb-2">Malzeme kalemleri</div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-muted-foreground border-b">
                                  <th className="text-left py-1">Ürün</th>
                                  <th className="text-right py-1">Adet</th>
                                  <th className="text-right py-1">Birim Fiyat</th>
                                  <th className="text-right py-1">Toplam</th>
                                </tr>
                              </thead>
                              <tbody>
                                {expense.items.map((item) => (
                                  <tr key={item.id} className="border-b last:border-0">
                                    <td className="py-1">
                                      {[item.product.name, item.product.brand, item.product.model].filter(Boolean).join(' / ')}
                                    </td>
                                    <td className="text-right py-1">{Number(item.quantity)} {item.product.unit}</td>
                                    <td className="text-right py-1">{formatCurrency(Number(item.unitPrice))}</td>
                                    <td className="text-right py-1 font-medium">{formatCurrency(Number(item.totalPrice))}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
