import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma';
import { activityLogsService } from '../activity-logs/activity-logs.service';

export const settingsService = {
  async get() {
    let setting = await prisma.setting.findFirst();
    if (!setting) {
      setting = await prisma.setting.create({ data: {} });
    }
    return setting;
  },

  async update(data: {
    companyName?: string;
    companyPhone?: string;
    companyAddress?: string;
    companyEmail?: string;
    logoUrl?: string;
    defaultQuoteValidityDays?: number;
    defaultTaxRate?: number;
    defaultWarrantyNote?: string;
    defaultPaymentNote?: string;
  }, userId?: string) {
    const existing = await this.get();
    const updateData: Prisma.SettingUpdateInput = { ...data };
    if (data.defaultTaxRate !== undefined) {
      updateData.defaultTaxRate = new Prisma.Decimal(data.defaultTaxRate);
    }
    const updated = await prisma.setting.update({ where: { id: existing.id }, data: updateData });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_SETTINGS',
      module: 'settings',
      entityType: 'Setting',
      entityId: updated.id,
      message: 'Ayarlar güncellendi',
    });
    return updated;
  },
};
