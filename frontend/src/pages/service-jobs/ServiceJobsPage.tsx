import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BriefcaseBusiness, Plus, Search, CalendarDays } from 'lucide-react';
import { serviceJobsApi } from '@/api/service-jobs.api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate } from '@/lib/utils';

const STATUS_LABELS = {
  PLANNED: 'Planlandı',
  IN_PROGRESS: 'Devam Ediyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
} as const;

const STATUS_COLORS = {
  PLANNED: 'secondary',
  IN_PROGRESS: 'default',
  COMPLETED: 'success',
  CANCELLED: 'destructive',
} as const;

export default function ServiceJobsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const { data: jobs = [], isLoading, isError } = useQuery({
    queryKey: ['service-jobs'],
    queryFn: () => serviceJobsApi.list().then((r) => r.data),
  });

  const { data: upcoming = [] } = useQuery({
    queryKey: ['service-jobs-upcoming', 7],
    queryFn: () => serviceJobsApi.upcoming(7).then((r) => r.data),
  });

  const filtered = jobs.filter((job) => {
    const matchesSearch =
      !search ||
      job.jobCode.toLowerCase().includes(search.toLowerCase()) ||
      job.customer?.name.toLowerCase().includes(search.toLowerCase()) ||
      job.customer?.phone?.includes(search) ||
      (job.description?.toLowerCase().includes(search.toLowerCase()) ?? false);

    const matchesStatus = statusFilter === 'all' || job.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">İşler</h1>
        <div className="flex gap-2">
          <Link to="/service-jobs/calendar">
            <Button variant="outline"><CalendarDays className="h-4 w-4 mr-2" /> Takvim</Button>
          </Link>
          <Link to="/service-jobs/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" /> İş Ekle
            </Button>
          </Link>
        </div>
      </div>

      {upcoming.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader><CardTitle className="text-base">Yaklaşan İşler</CardTitle></CardHeader>
          <CardContent className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.slice(0, 6).map((job) => (
              <Link key={job.id} to={`/service-jobs/${job.id}`} className="rounded-md border bg-white p-3 text-sm hover:bg-amber-50">
                <div className="font-mono font-semibold">{job.jobCode}</div>
                <div>{job.customer?.name || '-'}</div>
                <div className="text-muted-foreground">{job.scheduledAt ? formatDate(job.scheduledAt) : 'Plan tarihi yok'}</div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="İş kodu, müşteri adı veya telefon ara..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Durum Filtrele" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tüm Durumlar</SelectItem>
              <SelectItem value="PLANNED">Planlandı</SelectItem>
              <SelectItem value="IN_PROGRESS">Devam Ediyor</SelectItem>
              <SelectItem value="COMPLETED">Tamamlandı</SelectItem>
              <SelectItem value="CANCELLED">İptal</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BriefcaseBusiness className="h-4 w-4" /> {filtered.length} iş kaydı
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Yükleniyor...</div>
          ) : isError ? (
            <div className="p-8 text-center text-muted-foreground">İş kayıtları yüklenemedi.</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <BriefcaseBusiness className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Eşleşen iş kaydı yok</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>İş Kodu</TableHead>
                  <TableHead>Müşteri</TableHead>
                  <TableHead className="hidden md:table-cell">Telefon</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead className="hidden md:table-cell">Planlanan</TableHead>
                  <TableHead className="hidden md:table-cell">Başlangıç</TableHead>
                  <TableHead className="hidden md:table-cell">Tamamlanma</TableHead>
                  <TableHead className="hidden lg:table-cell">Açıklama</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((job) => (
                  <TableRow key={job.id} className="cursor-pointer hover:bg-muted/50">
                    <TableCell className="font-mono font-semibold">
                      <Link to={`/service-jobs/${job.id}`} className="hover:underline">
                        {job.jobCode}
                      </Link>
                    </TableCell>
                    <TableCell>{job.customer?.name || '-'}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{job.customer?.phone || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_COLORS[job.status] as any}>
                        {STATUS_LABELS[job.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">
                      {job.scheduledAt ? formatDate(job.scheduledAt) : '-'}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">
                      {job.startedAt ? formatDate(job.startedAt) : '-'}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">
                      {job.completedAt ? formatDate(job.completedAt) : '-'}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground truncate max-w-xs">
                      {job.description || '-'}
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
