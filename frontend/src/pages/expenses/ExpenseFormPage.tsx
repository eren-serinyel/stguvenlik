import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, Save, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { expensesApi, expenseCategoriesApi } from '@/api/expenses.api';
import { productsApi } from '@/api/products.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatCurrency } from '@/lib/utils';

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Nakit' },
  { value: 'CREDIT_CARD', label: 'Kredi Kartı' },
  { value: 'BANK_TRANSFER', label: 'Banka Havalesi' },
  { value: 'EFT', label: 'EFT' },
  { value: 'OTHER', label: 'Diğer' },
];

type ExpenseItem = { productId: string; quantity: string; unitPrice: string };

export default function ExpenseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState<ExpenseItem[]>([]);
  const [updatePrice, setUpdatePrice] = useState(true);

  const { data: existingExpense } = useQuery({
    queryKey: ['expense', id],
    queryFn: () => expensesApi.findById(id!).then((r) => r.data),
    enabled: isEdit,
  });

  const { data: catTree = [] } = useQuery({
    queryKey: ['expense-categories-tree'],
    queryFn: () => expenseCategoriesApi.list().then((r) => r.data),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products', { isActive: true }],
    queryFn: () => productsApi.list({ isActive: true }).then((r) => r.data),
  });

  const categoryOptions = catTree.flatMap((parent) => [
    { id: parent.id, label: parent.name, name: parent.name, parentName: '', parentId: undefined as string | undefined },
    ...((parent.children ?? []).map((child) => ({
      id: child.id,
      label: `${parent.name} / ${child.name}`,
      name: child.name,
      parentName: parent.name,
      parentId: parent.id,
    }))),
  ]);
  const selectedCat = categoryOptions.find((c) => c.id === categoryId);
  const hasLockedStockItems = Boolean(existingExpense?.items?.length);

  useEffect(() => {
    if (existingExpense) {
      setCategoryId(existingExpense.expenseCategoryId);
      setDescription(existingExpense.description || '');
      setAmount(String(Number(existingExpense.amount)));
      setPaymentMethod(existingExpense.paymentMethod);
      setDate(existingExpense.expenseDate.slice(0, 10));
      setItems([]);
    }
  }, [existingExpense]);

  // Check if it's material purchase (has children = Malzeme Alımı type, or specifically named)
  const isMaterialPurchase = [selectedCat?.name, selectedCat?.parentName]
    .filter(Boolean)
    .some((name) => name!.toLocaleLowerCase('tr-TR').includes('malzeme alımı'));

  useEffect(() => {
    if (!isMaterialPurchase) setItems([]);
  }, [isMaterialPurchase]);

  const addItem = () => setItems((v) => [...v, { productId: '', quantity: '1', unitPrice: '0' }]);
  const removeItem = (i: number) => setItems((v) => v.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof ExpenseItem, val: string) =>
    setItems((v) => v.map((item, idx) => idx === i ? { ...item, [field]: val } : item));

  const itemsTotal = items.reduce((s, it) => s + (parseFloat(it.quantity) || 0) * (parseFloat(it.unitPrice) || 0), 0);

  // If material purchase, auto-set amount
  useEffect(() => {
    if (isMaterialPurchase && items.length > 0) setAmount(String(itemsTotal));
  }, [itemsTotal, isMaterialPurchase]);

  const mutation = useMutation({
    mutationFn: () => {
      const basePayload = {
        expenseCategoryId: categoryId,
        description,
        amount: parseFloat(amount) || 0,
        paymentMethod,
        expenseDate: date,
      };
      if (isEdit) return expensesApi.update(id!, basePayload);

      return expensesApi.create({
        ...basePayload,
        items: isMaterialPurchase
          ? items
            .filter((it) => it.productId && parseFloat(it.quantity) > 0)
            .map((it) => ({
              productId: it.productId,
              quantity: parseFloat(it.quantity),
              unitPrice: parseFloat(it.unitPrice),
              totalPrice: parseFloat(it.quantity) * parseFloat(it.unitPrice),
            }))
          : undefined,
        updateProductPrice: updatePrice,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(isEdit ? 'Gider güncellendi' : 'Gider kaydedildi');
      navigate('/expenses');
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Hata'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/expenses')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Gider Düzenle' : 'Yeni Gider'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Gider Bilgileri</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Gider Kategorisi *</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger><SelectValue placeholder="Kategori seçin" /></SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tarih *</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Ödeme Yöntemi</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Açıklama</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Gider açıklaması..." />
            </div>
          </CardContent>
        </Card>

        {hasLockedStockItems && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="p-4 flex gap-3 text-sm text-amber-900">
              <AlertTriangle className="h-5 w-5 flex-shrink-0" />
              <div>Stok etkili ürün kalemleri bu ekranda değiştirilemez. Tarih, kategori, ödeme yöntemi ve açıklama güncellenir; tutar mevcut kalemlerden korunur.</div>
            </CardContent>
          </Card>
        )}

        {isMaterialPurchase && !isEdit && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Ürün Kalemleri (Stok Girişi)</CardTitle>
                <Button type="button" size="sm" variant="outline" onClick={addItem}>
                  <Plus className="h-4 w-4 mr-1" /> Ürün Ekle
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Ürün eklenmedi. "Ürün Ekle" butonuna tıklayın.</p>
              )}
              {items.map((item, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <Select value={item.productId} onValueChange={(v) => {
                      const p = products.find((pr) => pr.id === v);
                      updateItem(idx, 'productId', v);
                      if (p) {
                        updateItem(idx, 'unitPrice', p.purchasePrice);
                        if (p.category.expenseCategoryId) setCategoryId(p.category.expenseCategoryId);
                      }
                    }}>
                      <SelectTrigger className="w-full"><SelectValue placeholder="Ürün seçin" /></SelectTrigger>
                      <SelectContent>
                        {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} {p.brand ? `(${p.brand})` : ''}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    type="number" min="0.001" step="0.001" value={item.quantity}
                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                    className="w-24" placeholder="Adet"
                  />
                  <Input
                    type="number" min="0" step="0.01" value={item.unitPrice}
                    onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                    className="w-28" placeholder="Birim ₺"
                  />
                  <div className="text-sm font-medium min-w-[80px] text-right pt-2.5">
                    {formatCurrency((parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0))}
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => removeItem(idx)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {items.length > 0 && (
                <div className="flex justify-end pt-2 border-t font-semibold">
                  Toplam: {formatCurrency(itemsTotal)}
                </div>
              )}
              <div className="flex items-center gap-2 pt-2">
                <input type="checkbox" id="updatePrice" checked={updatePrice} onChange={(e) => setUpdatePrice(e.target.checked)} />
                <label htmlFor="updatePrice" className="text-sm">Alış fiyatlarını güncelle</label>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="space-y-2">
              <Label>Toplam Tutar (₺) *</Label>
              <Input
                type="number" min="0" step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                readOnly={(isMaterialPurchase && items.length > 0) || hasLockedStockItems}
                className={(isMaterialPurchase && items.length > 0) || hasLockedStockItems ? 'bg-muted' : ''}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={() => navigate('/expenses')}>İptal</Button>
          <Button type="submit" disabled={mutation.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {mutation.isPending ? 'Kaydediliyor...' : isEdit ? 'Güncelle' : 'Kaydet'}
          </Button>
        </div>
      </form>
    </div>
  );
}
