import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Search, ExternalLink, Package, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { productsApi } from '@/api/products.api';
import { productCategoriesApi } from '@/api/product-categories.api';
import { Product } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatCurrency } from '@/lib/utils';

export default function ProductsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [showInactive, setShowInactive] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => productCategoriesApi.list().then((r) => r.data),
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products', { search, categoryId, showInactive }],
    queryFn: () =>
      productsApi
        .list({
          search: search || undefined,
          categoryId: categoryId === 'all' ? undefined : categoryId,
          isActive: showInactive ? undefined : true,
        })
        .then((r) => r.data),
  });

  const toggleActive = useMutation({
    mutationFn: (p: Product) => productsApi.update(p.id, { isActive: !p.isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Ürün güncellendi'); },
    onError: () => toast.error('Hata oluştu'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => productsApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Ürün pasife alındı'); },
    onError: () => toast.error('Ürün silinemedi'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Ürünler</h1>
        <Button asChild>
          <Link to="/products/new">
            <Plus className="h-4 w-4 mr-2" /> Ürün Ekle
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Ürün ara..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Tüm Kategoriler" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tüm Kategoriler</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={showInactive ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowInactive((v) => !v)}
          >
            Pasif Ürünler
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" /> {products.length} ürün
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Yükleniyor...</div>
          ) : products.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Henüz ürün eklenmemiş</p>
              <Button asChild className="mt-3" size="sm">
                <Link to="/products/new"><Plus className="h-4 w-4 mr-1" /> Ürün Ekle</Link>
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ürün Adı</TableHead>
                  <TableHead className="hidden md:table-cell">Kategori</TableHead>
                  <TableHead className="hidden lg:table-cell">Marka / Model</TableHead>
                  <TableHead className="hidden xl:table-cell">Ürün Linki</TableHead>
                  <TableHead className="text-right">Alış</TableHead>
                  <TableHead className="text-right hidden md:table-cell">Min. Satış</TableHead>
                  <TableHead className="text-right">Ort. Satış</TableHead>
                  <TableHead className="text-right">Stok</TableHead>
                  <TableHead className="hidden md:table-cell">Durum</TableHead>
                  <TableHead className="text-right">İşlem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium">{p.name}</div>
                      {p.model && <div className="text-xs text-muted-foreground">{p.model}</div>}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="secondary" className="text-xs">{p.category.name}</Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">{[p.brand, p.model].filter(Boolean).join(' / ') || '-'}</TableCell>
                    <TableCell className="hidden xl:table-cell text-sm">
                      {p.productUrl ? (
                        <a href={p.productUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                          Link <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : '-'}
                    </TableCell>
                    <TableCell className="text-right text-sm">{formatCurrency(Number(p.purchasePrice))}</TableCell>
                    <TableCell className="text-right text-sm hidden md:table-cell">{formatCurrency(Number(p.minSalePrice))}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{formatCurrency(Number(p.averageSalePrice))}</TableCell>
                    <TableCell className={`text-right text-sm font-medium ${Number(p.stockQuantity) <= 0 ? 'text-red-600' : Number(p.stockQuantity) <= 5 ? 'text-orange-500' : 'text-green-600'}`}>
                      {Number(p.stockQuantity)} {p.unit}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant={p.isActive ? 'success' : 'outline'} className="text-xs">
                        {p.isActive ? 'Aktif' : 'Pasif'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {p.productUrl && (
                          <a href={p.productUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </a>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                          <Link to={`/products/${p.id}/edit`}>
                            <Pencil className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs"
                          onClick={() => toggleActive.mutate(p)}
                        >
                          {p.isActive ? 'Pasife Al' : 'Aktif Et'}
                        </Button>
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                          onClick={() => { if (confirm(`"${p.name}" pasife alınsın mı?`)) remove.mutate(p.id); }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
