import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pencil, FileDown, Loader2, CheckCircle, XCircle, Send, Ban, BriefcaseBusiness } from 'lucide-react';
import { toast } from 'sonner';
import { quotesApi } from '@/api/quotes.api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { formatCurrency, formatDate, QUOTE_STATUS_LABELS, QUOTE_STATUS_COLORS } from '@/lib/utils';

export default function QuoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [initialJobNote, setInitialJobNote] = useState('');

  const { data: quote, isLoading } = useQuery({
    queryKey: ['quote', id],
    queryFn: () => quotesApi.findById(id!).then((r) => r.data),
    enabled: !!id,
  });

  const updateStatus = useMutation({
    mutationFn: (status: string) => quotesApi.updateStatus(id!, status),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['quote', id] }); qc.invalidateQueries({ queryKey: ['quotes'] }); toast.success('Durum güncellendi'); },
    onError: () => toast.error('Hata'),
  });

  const approveQuote = useMutation({
    mutationFn: () => quotesApi.approve(id!, {
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      initialJobNote: initialJobNote || undefined,
    }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['quote', id] });
      qc.invalidateQueries({ queryKey: ['quotes'] });
      qc.invalidateQueries({ queryKey: ['service-jobs'] });
      qc.invalidateQueries({ queryKey: ['service-jobs-calendar'] });
      qc.invalidateQueries({ queryKey: ['service-jobs-upcoming'] });
      setApproveOpen(false);
      toast.success(`Teklif onaylandı, iş oluşturuldu: ${res.data.serviceJob.jobCode}`);
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Onaylanamadı'),
  });

  const convertToJob = useMutation({
    mutationFn: () => quotesApi.convertToJob(id!),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['quote', id] });
      qc.invalidateQueries({ queryKey: ['service-jobs'] });
      toast.success(`İş oluşturuldu: ${res.data.jobCode}`);
      navigate(`/service-jobs/${res.data.id}`);
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'İşe dönüştürülemedi'),
  });

  const handleGeneratePdf = async () => {
    if (!id) return;
    setGeneratingPdf(true);
    try {
      const res = await quotesApi.generatePdf(id);
      window.open(res.data.fileUrl, '_blank');
      qc.invalidateQueries({ queryKey: ['quote', id] });
      toast.success('PDF oluşturuldu');
    } catch {
      toast.error('PDF oluşturulamadı');
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (isLoading) return <div className="p-8 text-muted-foreground">Yükleniyor...</div>;
  if (!quote) return <div className="p-8 text-muted-foreground">Teklif bulunamadı</div>;

  const subtotal = Number(quote.subtotal);
  const labor = Number(quote.laborAmount);
  const discount = Number(quote.discountAmount);
  const taxAmt = Number(quote.taxAmount);
  const grandTotal = Number(quote.grandTotal);
  const costTotal = Number(quote.costTotal);
  const profit = Number(quote.profitTotal);
  const displayItems = [
    ...(quote.items || []),
    ...(labor > 0
      ? [{
        id: 'labor-line',
        quoteId: quote.id,
        productId: undefined,
        itemName: 'Montaj ve İşçilik',
        categoryName: 'Hizmet',
        quantity: '1',
        unit: 'Hizmet',
        unitSalePrice: String(labor),
        unitCostPrice: '0',
        totalSalePrice: String(labor),
        totalCostPrice: '0',
        sortOrder: (quote.items || []).length,
      }]
      : []),
  ];
  const displaySubtotal = subtotal + labor;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/quotes')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold font-mono">{quote.quoteNo}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge className={`text-xs ${QUOTE_STATUS_COLORS[quote.status as keyof typeof QUOTE_STATUS_COLORS]}`}>
                {QUOTE_STATUS_LABELS[quote.status as keyof typeof QUOTE_STATUS_LABELS]}
              </Badge>
              <span className="text-sm text-muted-foreground">{formatDate(quote.quoteDate)}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to={`/quotes/${id}/edit`}><Pencil className="h-4 w-4 mr-2" /> Düzenle</Link>
          </Button>
          {quote.serviceJob ? (
            <Button variant="outline" asChild>
              <Link to={`/service-jobs/${quote.serviceJob.id}`}>
                <BriefcaseBusiness className="h-4 w-4 mr-2" /> {quote.serviceJob.jobCode}
              </Link>
            </Button>
          ) : (
            <Button variant="outline" onClick={() => convertToJob.mutate()} disabled={convertToJob.isPending}>
              <BriefcaseBusiness className="h-4 w-4 mr-2" />
              {convertToJob.isPending ? 'Oluşturuluyor...' : 'İşe Dönüştür'}
            </Button>
          )}
          <Button onClick={handleGeneratePdf} disabled={generatingPdf}>
            {generatingPdf ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileDown className="h-4 w-4 mr-2" />}
            PDF Oluştur
          </Button>
        </div>
      </div>

      {/* Status Actions */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-2">
          <span className="text-sm font-medium self-center mr-2">Durum Değiştir:</span>
          {quote.status !== 'SENT' && quote.status !== 'APPROVED' && (
            <Button size="sm" variant="outline" onClick={() => updateStatus.mutate('SENT')}>
              <Send className="h-4 w-4 mr-1" /> Gönderildi
            </Button>
          )}
          {quote.status !== 'APPROVED' && (
            <Button size="sm" variant="outline" className="text-green-600 border-green-600" onClick={() => setApproveOpen(true)}>
              <CheckCircle className="h-4 w-4 mr-1" /> Onayla
            </Button>
          )}
          {quote.status !== 'REJECTED' && (
            <Button size="sm" variant="outline" className="text-red-600 border-red-600" onClick={() => updateStatus.mutate('REJECTED')}>
              <XCircle className="h-4 w-4 mr-1" /> Reddet
            </Button>
          )}
          {quote.status !== 'CANCELLED' && (
            <Button size="sm" variant="outline" className="text-gray-500" onClick={() => updateStatus.mutate('CANCELLED')}>
              <Ban className="h-4 w-4 mr-1" /> İptal
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Customer info */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Müşteri</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <div className="font-semibold text-base">{quote.customer?.name}</div>
            {quote.customer?.phone && <div className="text-muted-foreground">{quote.customer.phone}</div>}
            {quote.customer?.email && <div className="text-muted-foreground">{quote.customer.email}</div>}
            {quote.customer?.address && <div className="text-muted-foreground">{quote.customer.address}</div>}
          </CardContent>
        </Card>

        {/* Quote meta */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Teklif Detayı</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <div className="flex justify-between"><span className="text-muted-foreground">Teklif Tarihi</span><span>{formatDate(quote.quoteDate)}</span></div>
            {quote.validUntil && <div className="flex justify-between"><span className="text-muted-foreground">Geçerlilik</span><span>{formatDate(quote.validUntil)}</span></div>}
          </CardContent>
        </Card>
      </div>

      {/* Items */}
      <Card>
        <CardHeader><CardTitle className="text-base">Kalemler</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Açıklama</TableHead>
                <TableHead className="w-20 text-center">Adet</TableHead>
                <TableHead className="w-28 text-right">Birim Fiyat</TableHead>
                <TableHead className="w-28 text-muted-foreground text-right">Maliyet</TableHead>
                <TableHead className="w-28 text-right">Toplam</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="font-medium">{item.itemName}</div>
                    {item.categoryName && <div className="text-xs text-muted-foreground">{item.categoryName}</div>}
                  </TableCell>
                  <TableCell className="text-center">{Number(item.quantity)} {item.unit}</TableCell>
                  <TableCell className="text-right">{formatCurrency(Number(item.unitSalePrice))}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{formatCurrency(Number(item.unitCostPrice))}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(Number(item.totalSalePrice))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Totals + Internal */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Fiyat Özeti</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Ara Toplam</span><span>{formatCurrency(displaySubtotal)}</span></div>
              {discount > 0 && <div className="flex justify-between"><span className="text-muted-foreground">İndirim</span><span className="text-red-600">-{formatCurrency(discount)}</span></div>}
              <div className="flex justify-between"><span className="text-muted-foreground">KDV</span><span>{formatCurrency(taxAmt)}</span></div>
              <div className="flex justify-between font-bold text-lg border-t pt-2">
                <span>Genel Toplam</span><span>{formatCurrency(grandTotal)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-50 dark:bg-slate-900">
          <CardHeader><CardTitle className="text-base">İç Durum</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Maliyet</span><span>{formatCurrency(costTotal)}</span></div>
              <div className={`flex justify-between font-bold ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                <span>Kâr</span><span>{formatCurrency(profit)}</span>
              </div>
              <div className={`flex justify-between ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                <span>Marj</span><span>%{grandTotal > 0 ? ((profit / grandTotal) * 100).toFixed(1) : '0.0'}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Notes */}
      {(quote.customerNote || quote.internalNote) && (
        <Card>
          <CardHeader><CardTitle className="text-base">Notlar</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {quote.customerNote && <div><div className="font-medium text-xs text-muted-foreground mb-1">MÜŞTERİ NOTU</div><p>{quote.customerNote}</p></div>}
            {quote.internalNote && <div><div className="font-medium text-xs text-muted-foreground mb-1">İÇ NOT</div><p>{quote.internalNote}</p></div>}
          </CardContent>
        </Card>
      )}

      {/* PDF history */}
      {quote.pdfs && quote.pdfs.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">PDF Geçmişi</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {quote.pdfs.map((pdf) => (
                <div key={pdf.id} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{formatDate(pdf.createdAt)}</span>
                  <a href={pdf.fileUrl} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline"><FileDown className="h-4 w-4 mr-1" /> İndir</Button>
                  </a>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Teklifi Onayla</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Planlanan İş Tarihi/Saati</Label>
              <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>İlk İş Notu</Label>
              <Textarea value={initialJobNote} onChange={(e) => setInitialJobNote(e.target.value)} rows={3} placeholder="Kurulum planlandı..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)}>Vazgeç</Button>
            <Button onClick={() => approveQuote.mutate()} disabled={approveQuote.isPending}>
              {approveQuote.isPending ? 'Onaylanıyor...' : 'Onayla ve İş Oluştur'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
