import { NotFoundError } from '../../../common/errors';
import { toTrainerDashboardDto } from './dashboard.mapper';
import { trainerDashboardRepository } from './dashboard.repository';

export const trainerDashboardService = {
  async getSummary(userId: string) {
    const summary = await trainerDashboardRepository.findSummaryByUserId(userId);
    if (!summary) throw new NotFoundError('Trainer profile not found');
    return toTrainerDashboardDto(summary);
  },
};

