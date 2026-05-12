import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { serviceJobsApi } from '@/api/service-jobs.api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';

const STATUS_LABELS = {
  PLANNED: 'Planlandı',
  IN_PROGRESS: 'Devam Ediyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
} as const;

function nextMonth(value: string) {
  const [year, month] = value.split('-').map(Number);
  const date = new Date(year, month, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
}

export default function ServiceJobCalendarPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const firstDay = new Date(`${month}-01T00:00:00`);
  const lastDay = new Date(firstDay.getFullYear(), firstDay.getMonth() + 1, 0);
  const from = `${month}-01`;
  const to = nextMonth(month);

  const { data: jobs = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['service-jobs-calendar', month],
    queryFn: () => serviceJobsApi.list({ from, to }).then((r) => r.data),
  });

  const { data: allJobs = [] } = useQuery({
    queryKey: ['service-jobs'],
    queryFn: () => serviceJobsApi.list().then((r) => r.data),
  });

  const cells = useMemo(() => {
    const startOffset = (firstDay.getDay() + 6) % 7;
    const total = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;
    return Array.from({ length: total }, (_, idx) => {
      const day = idx - startOffset + 1;
      return day > 0 && day <= lastDay.getDate() ? day : null;
    });
  }, [month]);

  const jobsByDay = useMemo(() => {
    const map = new Map<number, typeof jobs>();
    jobs.forEach((job) => {
      if (!job.scheduledAt) return;
      const d = new Date(job.scheduledAt);
      if (d.getFullYear() !== firstDay.getFullYear() || d.getMonth() !== firstDay.getMonth()) return;
      const day = d.getDate();
      map.set(day, [...(map.get(day) || []), job]);
    });
    return map;
  }, [jobs, firstDay]);

  const unscheduledJobs = useMemo(
    () => allJobs.filter((job) => !job.scheduledAt && ['PLANNED', 'IN_PROGRESS'].includes(job.status)),
    [allJobs],
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon">
            <Link to="/service-jobs"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold">İş Takvimi</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>Yenile</Button>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-md border px-3 text-sm" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Aylık Görünüm</span>
            <Badge variant="outline">{jobs.length} planlı iş</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <div className="mb-3 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">Takvim yükleniyor...</div>}
          {isError && <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">Takvim verisi alınamadı. Yenile ile tekrar deneyin.</div>}
          {!isLoading && !isError && jobs.length === 0 && (
            <div className="mb-3 rounded-md border bg-amber-50 p-3 text-sm text-amber-800">
              Bu ay için planlanan iş bulunamadı. İşlerin takvimde görünmesi için Planlanan Tarih alanı dolu olmalı.
            </div>
          )}
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border bg-border">
            {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((d) => (
              <div key={d} className="bg-muted p-2 text-center text-xs font-medium">{d}</div>
            ))}
            {cells.map((day, idx) => (
              <div key={idx} className="min-h-28 bg-background p-2">
                {day && (
                  <>
                    <div className="mb-2 text-xs font-semibold">{day}</div>
                    <div className="space-y-1">
                      {(jobsByDay.get(day) || []).map((job) => (
                        <Link key={job.id} to={`/service-jobs/${job.id}`} className="block rounded-md border border-blue-200 bg-blue-50 p-1.5 text-xs text-blue-950 shadow-sm hover:bg-blue-100">
                          <div className="font-mono font-semibold">{job.jobCode}</div>
                          <div className="truncate">{job.customer?.name}</div>
                          <Badge variant="outline" className="mt-1 text-[10px]">{STATUS_LABELS[job.status]}</Badge>
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {unscheduledJobs.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Plan Tarihi Olmayan İşler</CardTitle></CardHeader>
          <CardContent className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {unscheduledJobs.map((job) => (
              <Link key={job.id} to={`/service-jobs/${job.id}`} className="rounded-md border bg-white p-3 text-sm hover:bg-muted/40">
                <div className="font-mono font-semibold">{job.jobCode}</div>
                <div>{job.customer?.name || '-'}</div>
                <div className="text-xs text-muted-foreground">{job.createdAt ? `Oluşturuldu: ${formatDate(job.createdAt)}` : 'Plan tarihi yok'}</div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
