import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { expenseCategoriesApi } from '@/api/expenses.api';
import { ExpenseCategory } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function ExpenseCategoriesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [form, setForm] = useState({ name: '', parentId: '' });

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['expense-categories-tree'],
    queryFn: () => expenseCategoriesApi.list().then((r) => r.data),
  });

  const { data: flatCats = [] } = useQuery({
    queryKey: ['expense-categories-flat'],
    queryFn: () => expenseCategoriesApi.listFlat().then((r) => r.data),
  });

  const topLevel = flatCats.filter((c) => !c.parentId);

  const save = useMutation({
    mutationFn: () =>
      editing
        ? expenseCategoriesApi.update(editing.id, { name: form.name })
        : expenseCategoriesApi.create({ name: form.name, parentId: form.parentId === 'none' ? undefined : form.parentId || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expense-categories-tree'] });
      qc.invalidateQueries({ queryKey: ['expense-categories-flat'] });
      toast.success(editing ? 'Kategori güncellendi' : 'Kategori eklendi');
      setOpen(false);
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Hata'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => expenseCategoriesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expense-categories-tree'] });
      qc.invalidateQueries({ queryKey: ['expense-categories-flat'] });
      toast.success('Kategori silindi');
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Silinemedi'),
  });

  const openNew = () => { setEditing(null); setForm({ name: '', parentId: 'none' }); setOpen(true); };
  const openEdit = (c: ExpenseCategory) => { setEditing(c); setForm({ name: c.name, parentId: c.parentId || '' }); setOpen(true); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gider Kategorileri</h1>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Ürün kategorileri (Ana → Alt)</CardTitle></CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 text-muted-foreground">Yükleniyor...</div>
          ) : (
            <div className="divide-y">
              {categories.map((cat) => (
                <div key={cat.id} className="p-4">
                  <div className="flex items-center justify-between">
                    <Link to={`/expense-categories/${cat.id}`} className="font-medium hover:underline">{cat.name}</Link>
                    <Badge variant="outline" className="text-xs">Sabit</Badge>
                  </div>
                  {cat.children && cat.children.length > 0 && (
                    <div className="mt-2 ml-4 space-y-1">
                      {cat.children.map((sub) => (
                        <div key={sub.id} className="flex items-center justify-between py-1">
                          <div className="text-sm flex items-center gap-2">
                            <span className="text-muted-foreground">└</span>
                            <Link to={`/expense-categories/${sub.id}`} className="hover:underline">{sub.name}</Link>
                            <Badge variant="secondary" className="text-xs">Alt</Badge>
                          </div>
                          <Badge variant="outline" className="text-xs">Sabit</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Kategori Düzenle' : 'Yeni Kategori'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {!editing && (
              <div className="space-y-2">
                <Label>Üst Kategori (opsiyonel)</Label>
                <Select value={form.parentId} onValueChange={(v) => setForm((f) => ({ ...f, parentId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Ana kategori (seçilmezse ana olur)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Ana Kategori</SelectItem>
                    {topLevel.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Kategori Adı *</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Kategori adı" autoFocus />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={() => save.mutate()} disabled={!form.name || save.isPending}>
              {save.isPending ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
