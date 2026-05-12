import { Response } from 'express';
import { z } from 'zod';
import { serviceJobsService } from './service-jobs.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const addLogSchema = z.object({
  note: z.string().min(1, 'Not gerekli'),
});

const updateStatusSchema = z.object({
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
});

const createJobSchema = z.object({
  customerId: z.string().min(1, 'Müşteri seçimi gerekli'),
  quoteId: z.string().optional().nullable(),
  description: z.string().optional(),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
  startedAt: z.string().datetime().optional().nullable(),
  completedAt: z.string().datetime().optional().nullable(),
  initialLogNote: z.string().optional(),
});

const updateJobSchema = z.object({
  customerId: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
  startedAt: z.string().datetime().optional().nullable(),
  completedAt: z.string().datetime().optional().nullable(),
});

export const serviceJobsController = {
  async list(req: AuthRequest, res: Response) {
    res.json(await serviceJobsService.list({
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
    }));
  },

  async upcoming(req: AuthRequest, res: Response) {
    const days = Number(req.query.days ?? 7);
    res.json(await serviceJobsService.upcoming(Number.isFinite(days) ? days : 7));
  },

  async findById(req: AuthRequest, res: Response) {
    res.json(await serviceJobsService.findById(req.params.id));
  },

  async findByCode(req: AuthRequest, res: Response) {
    res.json(await serviceJobsService.findByCode(req.params.jobCode));
  },

  async create(req: AuthRequest, res: Response) {
    const parsed = createJobSchema.parse(req.body);
    res.status(201).json(
      await serviceJobsService.create(parsed.customerId, req.userId!, {
        quoteId: parsed.quoteId,
        description: parsed.description,
        status: parsed.status as any,
        scheduledAt: parsed.scheduledAt ? new Date(parsed.scheduledAt) : undefined,
        startedAt: parsed.startedAt ? new Date(parsed.startedAt) : undefined,
        completedAt: parsed.completedAt ? new Date(parsed.completedAt) : undefined,
        initialLogNote: parsed.initialLogNote,
      })
    );
  },

  async update(req: AuthRequest, res: Response) {
    const parsed = updateJobSchema.parse(req.body);
    res.json(
      await serviceJobsService.update(req.params.id, req.userId!, {
        customerId: parsed.customerId,
        description: parsed.description,
        status: parsed.status as any,
        scheduledAt: parsed.scheduledAt ? new Date(parsed.scheduledAt) : parsed.scheduledAt === null ? null : undefined,
        startedAt: parsed.startedAt ? new Date(parsed.startedAt) : undefined,
        completedAt: parsed.completedAt ? new Date(parsed.completedAt) : undefined,
      })
    );
  },

  async cancel(req: AuthRequest, res: Response) {
    res.json(await serviceJobsService.cancel(req.params.id, req.userId!));
  },

  async addLog(req: AuthRequest, res: Response) {
    const { note } = addLogSchema.parse(req.body);
    res.status(201).json(await serviceJobsService.addLog(req.params.id, note, req.userId));
  },

  async updateStatus(req: AuthRequest, res: Response) {
    const { status } = updateStatusSchema.parse(req.body);
    res.json(await serviceJobsService.updateStatus(req.params.id, status, req.userId));
  },

  async consumeMaterials(req: AuthRequest, res: Response) {
    res.json(await serviceJobsService.consumeMaterials(req.params.id, req.userId!));
  },
};
