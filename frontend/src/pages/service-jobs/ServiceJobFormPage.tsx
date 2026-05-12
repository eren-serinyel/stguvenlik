import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import { toast } from 'sonner';
import { serviceJobsApi } from '@/api/service-jobs.api';
import { customersApi } from '@/api/customers.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ServiceJob } from '@/types';

const STATUS_OPTIONS = [
  { value: 'PLANNED', label: 'Planlandı' },
  { value: 'IN_PROGRESS', label: 'Devam Ediyor' },
  { value: 'COMPLETED', label: 'Tamamlandı' },
  { value: 'CANCELLED', label: 'İptal' },
];

type FormData = {
  customerId: string;
  description: string;
  status: ServiceJob['status'];
  scheduledAt: string;
  startedAt: string;
  completedAt: string;
  initialLogNote: string;
};

type QuickCustomerForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
};

const emptyForm: FormData = {
  customerId: '',
  description: '',
  status: 'PLANNED',
  scheduledAt: '',
  startedAt: '',
  completedAt: '',
  initialLogNote: '',
};

export default function ServiceJobFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<FormData>(emptyForm);
  const [showQuickCustomer, setShowQuickCustomer] = useState(false);
  const [quickCustomer, setQuickCustomer] = useState<QuickCustomerForm>({
    name: '',
    phone: '',
    email: '',
    address: '',
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => customersApi.list().then((r) => r.data),
  });

  useEffect(() => {
    if (!isEdit && customers.length === 0) {
      setShowQuickCustomer(true);
    }
  }, [customers.length, isEdit]);

  const { data: job } = useQuery({
    queryKey: ['service-job', id],
    queryFn: () => serviceJobsApi.findById(id!).then((r) => r.data),
    enabled: isEdit,
  });

  useEffect(() => {
    if (job) {
      setForm({
        customerId: job.customerId,
        description: job.description || '',
        status: job.status,
        scheduledAt: job.scheduledAt ? job.scheduledAt.slice(0, 10) : '',
        startedAt: job.startedAt ? job.startedAt.slice(0, 10) : '',
        completedAt: job.completedAt ? job.completedAt.slice(0, 10) : '',
        initialLogNote: '',
      });
    }
  }, [job]);

  const set = (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const quickCustomerMutation = useMutation({
    mutationFn: () => customersApi.create(quickCustomer),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      setForm((f) => ({ ...f, customerId: res.data.id }));
      setQuickCustomer({ name: '', phone: '', email: '', address: '' });
      setShowQuickCustomer(false);
      toast.success('Müşteri eklendi');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Müşteri eklenemedi';
      toast.error(msg);
    },
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        customerId: form.customerId,
        description: form.description || undefined,
        status: form.status,
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : undefined,
        startedAt: form.startedAt ? new Date(form.startedAt).toISOString() : undefined,
        completedAt: form.completedAt ? new Date(form.completedAt).toISOString() : undefined,
        initialLogNote: isEdit ? undefined : (form.initialLogNote || undefined),
      };
      
      if (isEdit) {
        const { initialLogNote: _, ...updatePayload } = payload;
        return serviceJobsApi.update(id!, updatePayload);
      }
      return serviceJobsApi.create(payload);
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['service-jobs'] });
      qc.invalidateQueries({ queryKey: ['service-jobs-calendar'] });
      qc.invalidateQueries({ queryKey: ['service-jobs-upcoming'] });
      toast.success(isEdit ? 'İş güncellendi' : 'İş oluşturuldu');
      navigate(`/service-jobs/${res.data.id}`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Hata oluştu';
      toast.error(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId) {
      toast.error('Müşteri seçiniz');
      return;
    }
    mutation.mutate();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/service-jobs')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'İş Düzenle' : 'Yeni İş'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-base">İş Bilgileri</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Müşteri *</Label>
              <div className="flex gap-2">
                <Select value={form.customerId} onValueChange={(v) => setForm((f) => ({ ...f, customerId: v }))} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Müşteri seçin" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.phone ? `(${c.phone})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowQuickCustomer((v) => !v)}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Yeni Müşteri
                </Button>
              </div>
              {showQuickCustomer && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-md border p-3">
                  <Input
                    placeholder="Ad / Firma *"
                    value={quickCustomer.name}
                    onChange={(e) => setQuickCustomer((c) => ({ ...c, name: e.target.value }))}
                  />
                  <Input
                    placeholder="Telefon *"
                    value={quickCustomer.phone}
                    onChange={(e) => setQuickCustomer((c) => ({ ...c, phone: e.target.value }))}
                  />
                  <Input
                    placeholder="E-posta"
                    type="email"
                    value={quickCustomer.email}
                    onChange={(e) => setQuickCustomer((c) => ({ ...c, email: e.target.value }))}
                  />
                  <Input
                    placeholder="Adres"
                    value={quickCustomer.address}
                    onChange={(e) => setQuickCustomer((c) => ({ ...c, address: e.target.value }))}
                  />
                  <div className="md:col-span-2 flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowQuickCustomer(false)}>
                      Kapat
                    </Button>
                    <Button
                      type="button"
                      onClick={() => quickCustomerMutation.mutate()}
                      disabled={!quickCustomer.name.trim() || !quickCustomer.phone.trim() || quickCustomerMutation.isPending}
                    >
                      {quickCustomerMutation.isPending ? 'Ekleniyor...' : 'Müşteri Ekle'}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Açıklama</Label>
              <Textarea
                placeholder="İş açıklaması..."
                value={form.description}
                onChange={set('description')}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Durum</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as ServiceJob['status'] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Planlanan Tarih</Label>
                <Input
                  type="date"
                  value={form.scheduledAt}
                  onChange={set('scheduledAt')}
                />
              </div>
              <div className="space-y-2">
                <Label>Başlangıç Tarihi</Label>
                <Input
                  type="date"
                  value={form.startedAt}
                  onChange={set('startedAt')}
                />
              </div>
              <div className="space-y-2">
                <Label>Tamamlanma Tarihi</Label>
                <Input
                  type="date"
                  value={form.completedAt}
                  onChange={set('completedAt')}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {!isEdit && (
          <Card>
            <CardHeader><CardTitle className="text-base">İlk Log Notu</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>İş Açılışta Yazılacak Not</Label>
                <Textarea
                  placeholder="Örn: Müşteri direkt servis çağrısı yaptı..."
                  value={form.initialLogNote}
                  onChange={set('initialLogNote')}
                  rows={2}
                />
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={() => navigate('/service-jobs')}>
            İptal
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {mutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </form>
    </div>
  );
}
