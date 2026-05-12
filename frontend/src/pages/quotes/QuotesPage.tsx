import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, FileText } from 'lucide-react';
import { quotesApi } from '@/api/quotes.api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatDate, QUOTE_STATUS_LABELS, QUOTE_STATUS_COLORS } from '@/lib/utils';

const STATUSES = ['', 'DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'CANCELLED'];

export default function QuotesPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const navigate = useNavigate();

  const { data: quotes = [], isLoading } = useQuery({
    queryKey: ['quotes', statusFilter],
    queryFn: () => quotesApi.list(statusFilter || undefined).then((r) => r.data),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Teklifler</h1>
        <Button asChild><Link to="/quotes/new"><Plus className="h-4 w-4 mr-2" /> Yeni Teklif</Link></Button>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2 flex-wrap">
        {STATUSES.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={statusFilter === s ? 'default' : 'outline'}
            onClick={() => setStatusFilter(s)}
          >
            {s ? QUOTE_STATUS_LABELS[s as keyof typeof QUOTE_STATUS_LABELS] : 'Tümü'}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" /> {quotes.length} teklif
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Yükleniyor...</div>
          ) : quotes.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Teklif bulunamadı</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teklif No</TableHead>
                  <TableHead>Müşteri</TableHead>
                  <TableHead className="hidden md:table-cell">Tarih</TableHead>
                  <TableHead className="hidden md:table-cell">Geçerlilik</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                  <TableHead>Durum</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {quotes.map((q) => (
                  <TableRow
                    key={q.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/quotes/${q.id}`)}
                  >
                    <TableCell>
                      <Link to={`/quotes/${q.id}`} className="font-mono font-medium hover:underline">
                        {q.quoteNo}
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium">{q.customer?.name}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{formatDate(q.quoteDate)}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{q.validUntil ? formatDate(q.validUntil) : '-'}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(Number(q.grandTotal))}</TableCell>
                    <TableCell>
                      <Badge className={`text-xs ${QUOTE_STATUS_COLORS[q.status as keyof typeof QUOTE_STATUS_COLORS]}`}>
                        {QUOTE_STATUS_LABELS[q.status as keyof typeof QUOTE_STATUS_LABELS]}
                      </Badge>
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
