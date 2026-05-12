import { useState, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Save, Upload, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { settingsApi } from '@/api/settings.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function SettingsPage() {
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: settings, refetch } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get().then((r) => r.data),
  });

  const [form, setForm] = useState({
    companyName: '',
    companyPhone: '',
    companyEmail: '',
    companyAddress: '',
    defaultValidityDays: '30',
    taxRate: '20',
    defaultWarrantyNote: '',
    defaultPaymentNote: '',
  });

  // Sync form with fetched settings
  const [initialized, setInitialized] = useState(false);
  if (settings && !initialized) {
    setForm({
      companyName: settings.companyName || '',
      companyPhone: settings.companyPhone || '',
      companyEmail: settings.companyEmail || '',
      companyAddress: settings.companyAddress || '',
      defaultValidityDays: String(settings.defaultValidityDays ?? 30),
      taxRate: String(Number(settings.taxRate ?? 20)),
      defaultWarrantyNote: settings.defaultWarrantyNote || '',
      defaultPaymentNote: settings.defaultPaymentNote || '',
    });
    setInitialized(true);
  }

  const set = (f: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((v) => ({ ...v, [f]: e.target.value }));

  const save = useMutation({
    mutationFn: () =>
      settingsApi.update({
        ...form,
        defaultValidityDays: parseInt(form.defaultValidityDays),
        taxRate: parseFloat(form.taxRate),
      }),
    onSuccess: () => { refetch(); toast.success('Ayarlar kaydedildi'); },
    onError: () => toast.error('Hata'),
  });

  const uploadLogo = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('logo', file);
      return settingsApi.uploadLogo(fd);
    },
    onSuccess: () => { refetch(); toast.success('Logo yüklendi'); },
    onError: () => toast.error('Logo yüklenemedi'),
  });

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold">Ayarlar</h1>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4" /> Firma Bilgileri</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2"><Label>Firma Adı</Label><Input value={form.companyName} onChange={set('companyName')} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Telefon</Label><Input value={form.companyPhone} onChange={set('companyPhone')} /></div>
            <div className="space-y-2"><Label>E-posta</Label><Input type="email" value={form.companyEmail} onChange={set('companyEmail')} /></div>
          </div>
          <div className="space-y-2"><Label>Adres</Label><Textarea value={form.companyAddress} onChange={set('companyAddress')} rows={2} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Logo</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {settings?.logoUrl && (
            <img src={settings.logoUrl} alt="Logo" className="h-16 object-contain border rounded p-2" />
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { if (e.target.files?.[0]) uploadLogo.mutate(e.target.files[0]); }}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploadLogo.isPending}>
            <Upload className="h-4 w-4 mr-2" />
            {uploadLogo.isPending ? 'Yükleniyor...' : 'Logo Yükle'}
          </Button>
          <p className="text-xs text-muted-foreground">Maksimum 2MB, PNG veya JPG önerilir.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Teklif Varsayılanları</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Geçerlilik Süresi (Gün)</Label><Input type="number" min="1" value={form.defaultValidityDays} onChange={set('defaultValidityDays')} /></div>
            <div className="space-y-2"><Label>Varsayılan KDV (%)</Label><Input type="number" min="0" max="100" value={form.taxRate} onChange={set('taxRate')} /></div>
          </div>
          <div className="space-y-2"><Label>Varsayılan Garanti Notu</Label><Textarea value={form.defaultWarrantyNote} onChange={set('defaultWarrantyNote')} rows={2} /></div>
          <div className="space-y-2"><Label>Varsayılan Ödeme Notu</Label><Textarea value={form.defaultPaymentNote} onChange={set('defaultPaymentNote')} rows={2} /></div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          <Save className="h-4 w-4 mr-2" />
          {save.isPending ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
        </Button>
      </div>
    </div>
  );
}
