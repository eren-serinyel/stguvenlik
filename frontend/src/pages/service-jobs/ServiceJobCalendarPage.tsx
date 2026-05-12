import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { serviceJobsApi } from '@/api/service-jobs.api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const STATUS_LABELS = {
  PLANNED: 'Planlandı',
  IN_PROGRESS: 'Devam Ediyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
} as const;

export default function ServiceJobCalendarPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const firstDay = new Date(`${month}-01T00:00:00`);
  const lastDay = new Date(firstDay.getFullYear(), firstDay.getMonth() + 1, 0);
  const from = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1).toISOString();
  const to = new Date(firstDay.getFullYear(), firstDay.getMonth() + 1, 1).toISOString();

  const { data: jobs = [] } = useQuery({
    queryKey: ['service-jobs-calendar', month],
    queryFn: () => serviceJobsApi.list({ from, to }).then((r) => r.data),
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
      const day = d.getDate();
      map.set(day, [...(map.get(day) || []), job]);
    });
    return map;
  }, [jobs]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon"><Link to="/service-jobs"><ArrowLeft className="h-5 w-5" /></Link></Button>
          <h1 className="text-2xl font-bold">İş Takvimi</h1>
        </div>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-md border px-3 text-sm" />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Aylık Görünüm</CardTitle></CardHeader>
        <CardContent>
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
                        <Link key={job.id} to={`/service-jobs/${job.id}`} className="block rounded border bg-muted/40 p-1 text-xs hover:bg-muted">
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
    </div>
  );
}
