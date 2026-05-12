import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { quotesApi } from '@/api/quotes.api';
import { customersApi } from '@/api/customers.api';
import { productsApi } from '@/api/products.api';
import { productCategoriesApi } from '@/api/product-categories.api';
import { settingsApi } from '@/api/settings.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';

type LineItem = {
  categoryId: string;
  productId: string;
  itemName: string;
  categoryName: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  unitCostPreview: string;
};

const emptyLine = (): LineItem => ({ categoryId: '', productId: '', itemName: '', categoryName: '', quantity: '1', unit: 'Adet', unitPrice: '0', unitCostPreview: '0' });

export default function QuoteCreatePage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [customerId, setCustomerId] = useState('');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [lines, setLines] = useState<LineItem[]>([emptyLine()]);
  const [laborCost, setLaborCost] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxRate, setTaxRate] = useState('20');
  const [internalNotes, setInternalNotes] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [showQuickCustomer, setShowQuickCustomer] = useState(false);
  const [quickCustomer, setQuickCustomer] = useState({ name: '', phone: '', email: '', address: '' });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers', ''],
    queryFn: () => customersApi.list().then((r) => r.data),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products', { isActive: true }],
    queryFn: () => productsApi.list({ isActive: true }).then((r) => r.data),
  });

  const { data: productCategories = [] } = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => productCategoriesApi.list().then((r) => r.data),
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get().then((r) => r.data),
  });

  // Load settings defaults
  useEffect(() => {
    if (settings) {
      setTaxRate(String(Number(settings.taxRate ?? 20)));
      if (settings.defaultValidityDays) {
        const d = new Date();
        d.setDate(d.getDate() + settings.defaultValidityDays);
        setValidUntil(d.toISOString().slice(0, 10));
      }
    }
  }, [settings]);

  // Load quote for editing
  const { data: existingQuote } = useQuery({
    queryKey: ['quote', id],
    queryFn: () => quotesApi.findById(id!).then((r) => r.data),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingQuote) {
      setCustomerId(existingQuote.customerId);
      setQuoteDate(existingQuote.quoteDate.slice(0, 10));
      setValidUntil(existingQuote.validUntil ? existingQuote.validUntil.slice(0, 10) : '');
      setStatus(existingQuote.status);
      setLaborCost(String(Number(existingQuote.laborAmount)));
      setDiscountAmount(String(Number(existingQuote.discountAmount)));
      setTaxRate('0'); // taxAmount stored, not rate; keep default
      setInternalNotes(existingQuote.internalNote || '');
      setCustomerNotes(existingQuote.customerNote || '');
      setLines(
        existingQuote.items.map((it) => ({
          categoryId: products.find((p) => p.id === it.productId)?.categoryId || '',
          productId: it.productId || '',
          itemName: it.itemName,
          categoryName: it.categoryName || '',
          quantity: String(Number(it.quantity)),
          unit: it.unit || 'Adet',
          unitPrice: String(Number(it.unitSalePrice)),
          unitCostPreview: String(Number(it.unitCostPrice)),
        }))
      );
    }
  }, [existingQuote]);

  const updateLine = (idx: number, field: keyof LineItem, val: string) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, [field]: val } : l)));

  const selectProduct = useCallback(
    (idx: number, productId: string) => {
      if (productId === 'manual') {
        setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, productId: '', categoryId: '', categoryName: '', unit: 'Adet', unitCostPreview: '0' } : l)));
        return;
      }
      const p = products.find((pr) => pr.id === productId);
      if (p) {
        setLines((ls) =>
          ls.map((l, i) =>
            i === idx
              ? {
                ...l,
                categoryId: p.categoryId,
                productId,
                itemName: p.name + (p.brand ? ` (${p.brand})` : ''),
                categoryName: p.category.name,
                unit: p.unit,
                unitPrice: String(Number(p.averageSalePrice)),
                unitCostPreview: String(Number(p.purchasePrice)),
              }
              : l
          )
        );
      }
    },
    [products]
  );

  const removeLine = (idx: number) => setLines((ls) => ls.filter((_, i) => i !== idx));
  const addLine = () => setLines((ls) => [...ls, emptyLine()]);

  const quickCustomerMutation = useMutation({
    mutationFn: () => customersApi.create(quickCustomer),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      setCustomerId(res.data.id);
      setQuickCustomer({ name: '', phone: '', email: '', address: '' });
      setShowQuickCustomer(false);
      toast.success('Müşteri eklendi');
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Müşteri eklenemedi'),
  });

  // Calculations
  const subtotal = lines.reduce((s, l) => s + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitPrice) || 0), 0);
  const costTotal = lines.reduce((s, l) => s + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitCostPreview) || 0), 0);
  const labor = parseFloat(laborCost) || 0;
  const discount = parseFloat(discountAmount) || 0;
  const tax = parseFloat(taxRate) || 0;
  const taxAmount = (subtotal + labor - discount) * (tax / 100);
  const grandTotal = subtotal + labor - discount + taxAmount;
  const profit = grandTotal - costTotal;
  const margin = grandTotal > 0 ? (profit / grandTotal) * 100 : 0;

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        customerId,
        quoteDate,
        validUntil: validUntil || undefined,
        status,
        items: lines.filter((l) => l.itemName).map((l) => ({
          ...(l.productId
            ? {
              productId: l.productId,
              quantity: parseFloat(l.quantity) || 1,
              unitSalePrice: parseFloat(l.unitPrice) || 0,
            }
            : {
              itemName: l.itemName,
              categoryName: l.categoryName || undefined,
              quantity: parseFloat(l.quantity) || 1,
              unit: l.unit,
              unitSalePrice: parseFloat(l.unitPrice) || 0,
            }),
        })),
        laborAmount: labor,
        discountAmount: discount,
        taxAmount: (subtotal + labor - discount) * (tax / 100),
        internalNote: internalNotes,
        customerNote: customerNotes,
      };
      if (isEdit) return quotesApi.update(id!, payload);
      return quotesApi.create(payload);
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['quotes'] });
      toast.success(isEdit ? 'Teklif güncellendi' : 'Teklif oluşturuldu');
      navigate(`/quotes/${res.data.id}`);
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Hata'),
  });

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); mutation.mutate(); };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/quotes')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Teklif Düzenle' : 'Yeni Teklif'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Header info */}
        <Card>
          <CardHeader><CardTitle className="text-base">Teklif Bilgileri</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Müşteri *</Label>
              <div className="flex gap-2">
                <Select value={customerId} onValueChange={setCustomerId} required>
                  <SelectTrigger><SelectValue placeholder="Müşteri seçin" /></SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" onClick={() => setShowQuickCustomer((v) => !v)}>Yeni</Button>
              </div>
              {showQuickCustomer && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 rounded-md border p-3">
                  <Input placeholder="Ad / Firma" value={quickCustomer.name} onChange={(e) => setQuickCustomer((c) => ({ ...c, name: e.target.value }))} />
                  <Input placeholder="Telefon" value={quickCustomer.phone} onChange={(e) => setQuickCustomer((c) => ({ ...c, phone: e.target.value }))} />
                  <Input placeholder="E-posta" type="email" value={quickCustomer.email} onChange={(e) => setQuickCustomer((c) => ({ ...c, email: e.target.value }))} />
                  <div className="flex gap-2">
                    <Input placeholder="Adres" value={quickCustomer.address} onChange={(e) => setQuickCustomer((c) => ({ ...c, address: e.target.value }))} />
                    <Button
                      type="button"
                      onClick={() => quickCustomerMutation.mutate()}
                      disabled={!quickCustomer.name || !quickCustomer.phone || quickCustomerMutation.isPending}
                    >
                      Ekle
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Teklif Tarihi</Label>
                <Input type="date" value={quoteDate} onChange={(e) => setQuoteDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Geçerlilik Tarihi</Label>
                <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Durum</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRAFT">Taslak</SelectItem>
                    <SelectItem value="SENT">Gönderildi</SelectItem>
                    <SelectItem value="APPROVED">Onaylandı</SelectItem>
                    <SelectItem value="REJECTED">Reddedildi</SelectItem>
                    <SelectItem value="CANCELLED">İptal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Line Items */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Kalemler</CardTitle>
              <Button type="button" size="sm" variant="outline" onClick={addLine}>
                <Plus className="h-4 w-4 mr-1" /> Kalem Ekle
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[160px]">Kategori</TableHead>
                    <TableHead className="w-[220px]">Ürün</TableHead>
                    <TableHead>Açıklama / Adı</TableHead>
                    <TableHead className="w-32">Stok</TableHead>
                    <TableHead className="w-24">Adet</TableHead>
                    <TableHead className="w-28">Birim Fiyat</TableHead>
                    <TableHead className="w-28 text-muted-foreground">Maliyet (önizleme)</TableHead>
                    <TableHead className="w-28 text-right">Toplam</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Select value={line.categoryId || 'manual'} onValueChange={(v) => {
                          if (v === 'manual') {
                            setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, categoryId: '', productId: '', categoryName: '' } : l)));
                            return;
                          }
                          const cat = productCategories.find((c) => c.id === v);
                          setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, categoryId: v, productId: '', categoryName: cat?.name || '' } : l)));
                        }}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Kategori" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="manual">Manuel</SelectItem>
                            {productCategories.filter((c) => c.isActive).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Select value={line.productId || 'manual'} onValueChange={(v) => selectProduct(idx, v)}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Ürün seç..." /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="manual">Manuel giriş</SelectItem>
                            {products.filter((p) => !line.categoryId || p.categoryId === line.categoryId).map((p) => (
                              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                            ))}
                            {line.categoryId && products.filter((p) => p.categoryId === line.categoryId).length === 0 && (
                              <div className="px-2 py-2 text-xs text-muted-foreground">Bu kategoride ürün yok</div>
                            )}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-sm"
                          value={line.itemName}
                          onChange={(e) => updateLine(idx, 'itemName', e.target.value)}
                          placeholder="Ürün adı..."
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number" min="0.001" step="0.001" className="h-8 text-sm"
                          value={line.quantity}
                          onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        {line.productId ? (() => {
                          const p = products.find((pr) => pr.id === line.productId);
                          const stock = Number(p?.stockQuantity || 0);
                          const qty = parseFloat(line.quantity) || 0;
                          return (
                            <div className="text-xs leading-tight">
                              <div>{stock} {p?.unit || ''}</div>
                              {qty > stock && <div className="text-amber-600">Stok yetersiz: stok {stock}, teklif adedi {qty}</div>}
                            </div>
                          );
                        })() : <span className="text-xs text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number" min="0" step="0.01" className="h-8 text-sm"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(idx, 'unitPrice', e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="h-8 px-2 flex items-center justify-end text-sm text-muted-foreground bg-muted/40 rounded-md">
                          {formatCurrency(Number(line.unitCostPreview || 0))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium">
                        {formatCurrency((parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0))}
                      </TableCell>
                      <TableCell>
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeLine(idx)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Pricing + Internal summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Fiyat Ayarları</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>İşçilik / Montaj Bedeli (₺)</Label>
                <Input type="number" min="0" step="0.01" value={laborCost} onChange={(e) => setLaborCost(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>İndirim (₺)</Label>
                <Input type="number" min="0" step="0.01" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>KDV Oranı (%)</Label>
                <Input type="number" min="0" max="100" step="1" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-slate-50 dark:bg-slate-900">
            <CardHeader><CardTitle className="text-base">Özet (İç Kullanım)</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Ara Toplam</span><span>{formatCurrency(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">İşçilik</span><span>{formatCurrency(labor)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">İndirim</span><span className="text-red-600">-{formatCurrency(discount)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">KDV ({tax}%)</span><span>{formatCurrency(taxAmount)}</span></div>
                <div className="flex justify-between font-bold text-base border-t pt-2">
                  <span>Genel Toplam</span><span>{formatCurrency(grandTotal)}</span>
                </div>
                <div className="border-t pt-2 space-y-1">
                  <div className="flex justify-between text-muted-foreground"><span>Maliyet</span><span>{formatCurrency(costTotal)}</span></div>
                  <div className={`flex justify-between font-semibold ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    <span>Kâr</span><span>{formatCurrency(profit)}</span>
                  </div>
                  <div className={`flex justify-between ${margin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    <span>Marj</span><span>%{margin.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Notes */}
        <Card>
          <CardHeader><CardTitle className="text-base">Notlar</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Müşteriye Gösterilecek Notlar</Label>
                <Textarea value={customerNotes} onChange={(e) => setCustomerNotes(e.target.value)} rows={3} placeholder="PDF'te müşteriye görünür..." />
              </div>
              <div className="space-y-2">
                <Label>İç Notlar (Müşteriye Gösterilmez)</Label>
                <Textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} rows={3} placeholder="Sadece iç kullanım..." />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={() => navigate('/quotes')}>İptal</Button>
          <Button type="submit" disabled={!customerId || mutation.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {mutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </form>
    </div>
  );
}
