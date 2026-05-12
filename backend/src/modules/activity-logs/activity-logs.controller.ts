import { Response } from 'express';
import { activityLogsService } from './activity-logs.service';
import { AuthRequest } from '../../middleware/auth.middleware';

export const activityLogsController = {
  async list(req: AuthRequest, res: Response) {
    const { module, entityType, entityId, from, to } = req.query;
    res.json(await activityLogsService.list({
      module: module as string | undefined,
      entityType: entityType as string | undefined,
      entityId: entityId as string | undefined,
      from: from as string | undefined,
      to: to as string | undefined,
    }));
  },
};
