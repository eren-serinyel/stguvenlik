import { Response } from 'express';
import { dashboardService } from './dashboard.service';
import { AuthRequest } from '../../middleware/auth.middleware';

export const dashboardController = {
  async summary(_req: AuthRequest, res: Response) {
    res.json(await dashboardService.getSummary());
  },
};
