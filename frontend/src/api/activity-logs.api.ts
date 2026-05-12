import { api } from '../lib/api';
import { ActivityLog } from '../types';

export const activityLogsApi = {
  list: (params?: { module?: string; entityType?: string; entityId?: string; from?: string; to?: string }) =>
    api.get<ActivityLog[]>('/activity-logs', { params }),
};
