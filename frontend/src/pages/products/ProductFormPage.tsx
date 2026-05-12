import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import { toast } from 'sonner';
import { productsApi } from '@/api/products.api';
import { productCategoriesApi } from '@/api/product-categories.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const UNITS = ['Adet', 'Metre', 'Kutu', 'Paket', 'Set', 'Saat'];

type FormData = {
  categoryId: string; name: string; brand: string; model: string; description: string;
  purchasePrice: string; minSalePrice: string; averageSalePrice: string;
  stockQuantity: string; unit: string; productUrl: string; notes: string; isActive: boolean;
};

const emptyForm: FormData = {
  categoryId: '', name: '', brand: '', model: '', description: '',
  purchasePrice: '0', minSalePrice: '0', averageSalePrice: '0',
  stockQuantity: '0', unit: 'Adet', productUrl: '', notes: '', isActive: true,
};

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<FormData>(emptyForm);

  const { data: categories = [] } = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => productCategoriesApi.list().then((r) => r.data),
  });

  const { data: product } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productsApi.findById(id!).then((r) => r.data),
    enabled: isEdit,
  });

  useEffect(() => {
    if (product) {
      setForm({
        categoryId: product.categoryId,
        name: product.name,
        brand: product.brand || '',
        model: product.model || '',
        description: product.description || '',
        purchasePrice: product.purchasePrice,
        minSalePrice: product.minSalePrice,
        averageSalePrice: product.averageSalePrice,
        stockQuantity: product.stockQuantity,
        unit: product.unit,
        productUrl: product.productUrl || '',
        notes: product.notes || '',
        isActive: product.isActive,
      });
    }
  }, [product]);

  const set = (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        purchasePrice: parseFloat(form.purchasePrice) || 0,
        minSalePrice: parseFloat(form.minSalePrice) || 0,
        averageSalePrice: parseFloat(form.averageSalePrice) || 0,
        stockQuantity: parseFloat(form.stockQuantity) || 0,
        productUrl: form.productUrl || null,
      };
      if (isEdit) return productsApi.update(id!, payload);
      return productsApi.create(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(isEdit ? 'Ürün güncellendi' : 'Ürün eklendi');
      navigate('/products');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Hata oluştu';
      toast.error(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/products')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Ürün Düzenle' : 'Yeni Ürün'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Temel Bilgiler</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Kategori *</Label>
              <Select value={form.categoryId} onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v }))}>
                <SelectTrigger><SelectValue placeholder="Kategori seçin" /></SelectTrigger>
                <SelectContent>
                  {categories.filter((c) => c.isActive).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Ürün Adı *</Label>
              <Input placeholder="Örn: Hikvision DS-2CE76D0T" value={form.name} onChange={set('name')} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Marka</Label>
                <Input placeholder="Hikvision" value={form.brand} onChange={set('brand')} />
              </div>
              <div className="space-y-2">
                <Label>Model</Label>
                <Input placeholder="DS-2CE76D0T" value={form.model} onChange={set('model')} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Açıklama</Label>
              <Textarea placeholder="Ürün açıklaması..." value={form.description} onChange={set('description')} rows={2} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Fiyatlar</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Alış Fiyatı (₺)</Label>
                <Input type="number" min="0" step="0.01" value={form.purchasePrice} onChange={set('purchasePrice')} />
              </div>
              <div className="space-y-2">
                <Label>Min. Satış Fiyatı (₺)</Label>
                <Input type="number" min="0" step="0.01" value={form.minSalePrice} onChange={set('minSalePrice')} />
              </div>
              <div className="space-y-2">
                <Label>Ort. Satış Fiyatı (₺)</Label>
                <Input type="number" min="0" step="0.01" value={form.averageSalePrice} onChange={set('averageSalePrice')} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Stok & Durum</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Stok Adedi</Label>
                <Input type="number" min="0" step="0.001" value={form.stockQuantity} onChange={set('stockQuantity')} />
              </div>
              <div className="space-y-2">
                <Label>Birim</Label>
                <Select value={form.unit} onValueChange={(v) => setForm((f) => ({ ...f, unit: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              Aktif ürün
            </label>
            <div className="space-y-2">
              <Label>Ürün Linki (Akakçe/Tedarikçi)</Label>
              <Input type="url" placeholder="https://..." value={form.productUrl} onChange={set('productUrl')} />
              <p className="text-xs text-muted-foreground">Bu link müşterilere gösterilmez. Sadece iç kullanım içindir.</p>
            </div>
            <div className="space-y-2">
              <Label>İç Notlar</Label>
              <Textarea placeholder="Sadece iç kullanım için notlar..." value={form.notes} onChange={set('notes')} rows={2} />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={() => navigate('/products')}>İptal</Button>
          <Button type="submit" disabled={mutation.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {mutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </form>
    </div>
  );
}
