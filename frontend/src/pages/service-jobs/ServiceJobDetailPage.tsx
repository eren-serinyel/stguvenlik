import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, AlertCircle, CheckCircle, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { serviceJobsApi } from '@/api/service-jobs.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate, formatCurrency } from '@/lib/utils';

const STATUS_LABELS = {
  PLANNED: 'Planlandı',
  IN_PROGRESS: 'Devam Ediyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
} as const;

export default function ServiceJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [showConsumeConfirm, setShowConsumeConfirm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const { data: job, isLoading, isError } = useQuery({
    queryKey: ['service-job', id],
    queryFn: () => serviceJobsApi.findById(id!).then((r) => r.data),
    enabled: !!id,
  });

  const addLogMutation = useMutation({
    mutationFn: () => serviceJobsApi.addLog(id!, note),
    onSuccess: () => {
      setNote('');
      qc.invalidateQueries({ queryKey: ['service-job', id] });
      toast.success('Log eklendi');
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Log eklenemedi'),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') =>
      serviceJobsApi.updateStatus(id!, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-job', id] });
      qc.invalidateQueries({ queryKey: ['service-jobs'] });
      toast.success('Durum güncellendi');
    },
    onError: () => toast.error('Durum güncellenemedi'),
  });

  const consumeMaterialsMutation = useMutation({
    mutationFn: () => serviceJobsApi.consumeMaterials(id!),
    onSuccess: () => {
      setShowConsumeConfirm(false);
      qc.invalidateQueries({ queryKey: ['service-job', id] });
      qc.invalidateQueries({ queryKey: ['service-jobs'] });
      toast.success('Malzemeler stoktan düşüldü');
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Malzemeler düşülemedi';
      toast.error(message);
    },
  });

  const cancelJobMutation = useMutation({
    mutationFn: () => serviceJobsApi.cancel(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-jobs'] });
      toast.success('İş iptal edildi');
      navigate('/service-jobs');
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'İş iptal edilemedi'),
  });

  if (isLoading) return <div className="p-8 text-muted-foreground">Yükleniyor...</div>;
  if (isError || !job) return <div className="p-8 text-muted-foreground">İş kaydı bulunamadı.</div>;

  const quoteItems = [
    ...(job.quote?.items || []),
    ...(Number(job.quote?.laborAmount || 0) > 0
      ? [{
        id: 'labor-line',
        quoteId: job.quote!.id,
        itemName: 'Montaj ve İşçilik',
        categoryName: 'Hizmet',
        quantity: '1',
        unit: 'Hizmet',
        unitSalePrice: job.quote!.laborAmount!,
        unitCostPrice: '0',
        totalSalePrice: job.quote!.laborAmount!,
        totalCostPrice: '0',
        sortOrder: (job.quote?.items || []).length,
        productId: undefined,
      }]
      : []),
  ];
  const hasQuote = !!job.quote;
  const hasStockQuoteItems = (job.quote?.items || []).some((item) => item.productId);
  const canConsumeItems = hasQuote && !job.materialsConsumedAt && hasStockQuoteItems;
  const canEdit = job.status !== 'CANCELLED';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/service-jobs')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold font-mono">{job.jobCode}</h1>
            <p className="text-sm text-muted-foreground">İş Kaydı</p>
          </div>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Button variant="outline" onClick={() => navigate(`/service-jobs/${id}/edit`)}>
              <Pencil className="h-4 w-4 mr-2" /> Düzenle
            </Button>
          )}
          {job.status !== 'CANCELLED' && (
            <>
              {showCancelConfirm ? (
                <div className="flex gap-2 items-center bg-destructive/10 border border-destructive/30 rounded-md px-3 py-1">
                  <span className="text-sm text-destructive font-medium">Emin misiniz?</span>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => cancelJobMutation.mutate()}
                    disabled={cancelJobMutation.isPending}
                  >
                    Evet
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCancelConfirm(false)}
                    disabled={cancelJobMutation.isPending}
                  >
                    Hayır
                  </Button>
                </div>
              ) : (
                <Button
                  variant="destructive"
                  onClick={() => setShowCancelConfirm(true)}
                  disabled={cancelJobMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-2" /> İptal Et
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Müşteri</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <div className="font-medium">{job.customer?.name || '-'}</div>
            {job.customer?.phone && <div>{job.customer.phone}</div>}
            {job.customer?.email && <div>{job.customer.email}</div>}
            {job.customer?.address && <div className="text-muted-foreground">{job.customer.address}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Teklif</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            {job.quote ? (
              <Link to={`/quotes/${job.quote.id}`} className="hover:underline font-medium">{job.quote.quoteNo}</Link>
            ) : (
              <span>-</span>
            )}
            <div className="text-muted-foreground">Durum: {STATUS_LABELS[job.status]}</div>
            <div className="text-muted-foreground">Planlanan: {job.scheduledAt ? formatDate(job.scheduledAt) : '-'}</div>
            <div className="text-muted-foreground">Başlangıç: {job.startedAt ? formatDate(job.startedAt) : '-'}</div>
            <div className="text-muted-foreground">Tamamlanma: {job.completedAt ? formatDate(job.completedAt) : '-'}</div>
          </CardContent>
        </Card>
      </div>

      {job.materialsConsumedAt && (
        <div className="border border-green-200 bg-green-50 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
          <div className="text-green-800">
            Malzemeler stoktan düşüldü ({formatDate(job.materialsConsumedAt)})
          </div>
        </div>
      )}

      {canConsumeItems && (
        <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-amber-800">
            Teklif kalemleri henüz stoktan düşülmedi
          </div>
        </div>
      )}

      {hasQuote && quoteItems.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Tekliften Gelen Kalemler</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b">
                  <tr>
                    <th className="text-left py-2 px-2">Kalem</th>
                    <th className="text-left py-2 px-2">Kategori</th>
                    <th className="text-right py-2 px-2">Adet</th>
                    <th className="text-left py-2 px-2">Birim</th>
                    <th className="text-right py-2 px-2">Birim Fiyat</th>
                    <th className="text-right py-2 px-2">Toplam</th>
                    <th className="text-left py-2 px-2">Tür</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {quoteItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 px-2">
                        {item.itemName}
                      </td>
                      <td className="py-2 px-2">{item.categoryName || '-'}</td>
                      <td className="py-2 px-2 text-right">{item.quantity}</td>
                      <td className="py-2 px-2">{item.unit}</td>
                      <td className="py-2 px-2 text-right">{formatCurrency(Number(item.unitSalePrice))}</td>
                      <td className="py-2 px-2 text-right">{formatCurrency(Number(item.totalSalePrice))}</td>
                      <td className="py-2 px-2">{item.productId ? 'Ürün' : 'Manuel/Hizmet'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {canConsumeItems && (
              <div className="mt-4">
                {showConsumeConfirm ? (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Malzemeleri stoktan düşürmek istediğinizden emin misiniz?</p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => consumeMaterialsMutation.mutate()}
                        disabled={consumeMaterialsMutation.isPending}
                      >
                        Evet, Düş
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowConsumeConfirm(false)}
                        disabled={consumeMaterialsMutation.isPending}
                      >
                        İptal
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setShowConsumeConfirm(true)}
                    disabled={consumeMaterialsMutation.isPending}
                  >
                    Teklif Kalemlerini Stoktan Düş
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">İş Detayı</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Durum</Label>
            <Select value={job.status} onValueChange={(v) => updateStatusMutation.mutate(v as 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED')}>
              <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PLANNED">Planlandı</SelectItem>
                <SelectItem value="IN_PROGRESS">Devam Ediyor</SelectItem>
                <SelectItem value="COMPLETED">Tamamlandı</SelectItem>
                <SelectItem value="CANCELLED">İptal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Açıklama</Label>
            <Input value={job.description || '-'} readOnly />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Log Ekle</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Yapılan işlem notu..." />
          <Button type="button" onClick={() => addLogMutation.mutate()} disabled={!note.trim() || addLogMutation.isPending}>
            <Plus className="h-4 w-4 mr-2" /> Log Ekle
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Geçmiş</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {job.logs && job.logs.length > 0 ? (
            job.logs.map((log) => (
              <div key={log.id} className="border rounded-md p-3">
                <div className="text-sm font-medium">{log.note}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {formatDate(log.actionDate)}
                  {log.createdBy?.name ? ` • ${log.createdBy.name}` : ''}
                </div>
              </div>
            ))
          ) : (
            <div className="text-sm text-muted-foreground">Henüz log kaydı yok.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
