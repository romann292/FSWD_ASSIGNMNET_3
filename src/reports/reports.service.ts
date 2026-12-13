import { Injectable, Inject } from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { IFixFlowStorage } from '../storage/storage.interface';
import { User, UserRole, RequestStatus } from '../common/enums';

@Injectable()
export class ReportsService {
  constructor(
    @Inject(FIXFLOW_STORE)
    private readonly storage: IFixFlowStorage,
  ) {}

  async getDashboard(user: User) {
    const allRequests = await this.storage.getAllRequests();

    if (user.role === UserRole.REQUESTER) {
      // Requesters see their request counts by status
      const userRequests = allRequests.filter(
        (r) => r.requesterId === user.id,
      );

      const countsByStatus: Record<string, number> = {
        OPEN: 0,
        ASSIGNED: 0,
        IN_PROGRESS: 0,
        RESOLVED: 0,
        CLOSED: 0,
        CANCELLED: 0,
      };

      userRequests.forEach((r) => {
        countsByStatus[r.status] = (countsByStatus[r.status] || 0) + 1;
      });

      return {
        role: user.role,
        totalRequests: userRequests.length,
        countsByStatus,
      };
    }

    if (user.role === UserRole.TECHNICIAN) {
      // Technicians see assigned-job counts by status and current workload
      const techRequests = allRequests.filter(
        (r) => r.assignedTechnicianId === user.id,
      );

      const countsByStatus: Record<string, number> = {
        ASSIGNED: 0,
        IN_PROGRESS: 0,
        RESOLVED: 0,
        CLOSED: 0,
      };

      techRequests.forEach((r) => {
        countsByStatus[r.status] = (countsByStatus[r.status] || 0) + 1;
      });

      const currentWorkload =
        (countsByStatus.ASSIGNED || 0) + (countsByStatus.IN_PROGRESS || 0);

      const feedbacks = await this.storage.getFeedbackForTechnician(user.id);
      const totalRatings = feedbacks.length;
      const averageRating =
        totalRatings > 0
          ? Number(
              (
                feedbacks.reduce((acc, f) => acc + f.rating, 0) / totalRatings
              ).toFixed(2),
            )
          : null;

      return {
        role: user.role,
        totalAssigned: techRequests.length,
        currentWorkload,
        countsByStatus,
        feedbackCount: totalRatings,
        averageRating,
      };
    }

    if (user.role === UserRole.DISPATCHER) {
      // Dispatchers see system-wide counts by status and category plus workload per technician
      const countsByStatus: Record<string, number> = {
        OPEN: 0,
        ASSIGNED: 0,
        IN_PROGRESS: 0,
        RESOLVED: 0,
        CLOSED: 0,
        CANCELLED: 0,
      };

      const countsByCategory: Record<number, number> = {};

      allRequests.forEach((r) => {
        countsByStatus[r.status] = (countsByStatus[r.status] || 0) + 1;
        countsByCategory[r.categoryId] =
          (countsByCategory[r.categoryId] || 0) + 1;
      });

      // Get technician workloads and ratings
      const technicians = await this.storage.getAllTechnicians();
      const technicianReports = await Promise.all(
        technicians.map(async (tech) => {
          const techWorkload =
            await this.storage.countActiveWorkloadForTechnician(tech.id);
          const feedbacks = await this.storage.getFeedbackForTechnician(tech.id);
          const totalFeedbacks = feedbacks.length;
          const averageRating =
            totalFeedbacks > 0
              ? Number(
                  (
                    feedbacks.reduce((sum, f) => sum + f.rating, 0) /
                    totalFeedbacks
                  ).toFixed(2),
                )
              : null;

          return {
            id: tech.id,
            fullName: tech.fullName,
            email: tech.email,
            supportedCategories: tech.supportedCategoryIds || [],
            activeWorkload: techWorkload,
            feedbackCount: totalFeedbacks,
            averageRating,
          };
        }),
      );

      const categories = await this.storage.listCategories(false);
      const categorySummary = categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        active: cat.active,
        requestCount: countsByCategory[cat.id] || 0,
      }));

      return {
        role: user.role,
        totalRequests: allRequests.length,
        countsByStatus,
        categories: categorySummary,
        technicians: technicianReports,
      };
    }

    return {};
  }
}

