import { Prisma } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/AppError.js';
import { createEventsRepository } from './events.repository.js';

export function isAdminRole(user) {
  return user?.role === 'ADMIN' || user?.role === 'MASTER_ADMIN';
}

export function formatEvent(event) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: new Date(event.dateTime).toISOString(),
    ticketPrice: new Prisma.Decimal(event.ticketPrice).toFixed(2),
    seatsAvailable: event.seatsAvailable,
    organiserId: event.organiserId ?? null,
    approvalStatus: event.approvalStatus ?? 'APPROVED',
    ...(event.organiser
      ? {
          organiser: {
            id: event.organiser.id,
            name: event.organiser.name,
            email: event.organiser.email,
          },
        }
      : {}),
    createdAt: new Date(event.createdAt).toISOString(),
    updatedAt: new Date(event.updatedAt).toISOString(),
  };
}

export function createEventsService({
  eventsRepository = createEventsRepository(),
} = {}) {
  async function assertUniqueEventCode(eventCode, excludeId) {
    const existing = await eventsRepository.findByEventCodeInsensitive(eventCode, {
      excludeId,
    });
    if (existing) {
      throw new ConflictError('Event code already exists');
    }
  }

  return {
    async listEvents({ includePast = false } = {}, currentUser) {
      if (includePast && !isAdminRole(currentUser)) {
        throw new ForbiddenError('Only admins can view past events');
      }
      const events = await eventsRepository.findMany({
        includePast,
        approvalStatus: 'APPROVED',
      });
      return events.map(formatEvent);
    },

    async listPendingEvents() {
      const events = await eventsRepository.findMany({
        includePast: true,
        approvalStatus: 'PENDING',
        includeOrganiser: true,
        orderBy: { createdAt: 'asc' },
      });
      return events.map(formatEvent);
    },

    async listOrganiserEvents(organiserId) {
      const events = await eventsRepository.findMany({
        includePast: true,
        approvalStatus: 'ALL',
        organiserId,
        orderBy: { createdAt: 'desc' },
      });
      return events.map(formatEvent);
    },

    async searchEvents(filters = {}) {
      const events = await eventsRepository.findMany({
        includePast: false,
        approvalStatus: 'APPROVED',
        filters,
      });
      return events.map(formatEvent);
    },

    async getEventById(id, currentUser) {
      const event = await eventsRepository.findActiveById(id);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      const canViewUnapproved =
        isAdminRole(currentUser) || (event.organiserId && event.organiserId === currentUser?.id);
      if (event.approvalStatus !== 'APPROVED' && !canViewUnapproved) {
        throw new NotFoundError('Event not found');
      }

      return formatEvent(event);
    },

    async createEvent(data, currentUser) {
      await assertUniqueEventCode(data.eventCode);

      const directAdmin = isAdminRole(currentUser);
      const createPayload = {
        ...data,
        approvalStatus: directAdmin ? 'APPROVED' : 'PENDING',
        organiserId: directAdmin ? null : (currentUser?.id ?? null),
      };

      try {
        const created = await eventsRepository.create(createPayload);
        return formatEvent(created);
      } catch (err) {
        if (err?.code === 'P2002') {
          throw new ConflictError('Event code already exists');
        }
        throw err;
      }
    },

    async updateEvent(id, data) {
      const existing = await eventsRepository.findActiveById(id);
      if (!existing) {
        throw new NotFoundError('Event not found');
      }

      if (data.eventCode !== undefined) {
        await assertUniqueEventCode(data.eventCode, id);
      }

      try {
        const updated = await eventsRepository.updateActiveById(id, data);
        return formatEvent(updated);
      } catch (err) {
        if (err?.code === 'P2025') {
          throw new NotFoundError('Event not found');
        }
        if (err?.code === 'P2002') {
          throw new ConflictError('Event code already exists');
        }
        throw err;
      }
    },

    async deleteEvent(id) {
      try {
        const deleted = await eventsRepository.softDeleteById(id);
        return formatEvent(deleted);
      } catch (err) {
        if (err?.code === 'P2025') {
          throw new NotFoundError('Event not found');
        }
        throw err;
      }
    },

    async addSeats(id, seats) {
      const updated = await eventsRepository.addSeatsAtomic(id, seats);
      if (!updated) {
        throw new NotFoundError('Event not found');
      }
      return formatEvent(updated);
    },

    async approveEvent(id) {
      const updated = await eventsRepository.updateApprovalStatusAtomic(id, {
        nextStatus: 'APPROVED',
        requireUpcoming: true,
      });

      if (!updated) {
        const existing = await eventsRepository.findActiveById(id);
        if (!existing) {
          throw new NotFoundError('Event not found');
        }
        if (existing.approvalStatus === 'APPROVED') {
          throw new ConflictError('Event is already approved');
        }
        throw new BadRequestError('Cannot approve an event whose start time has already passed');
      }

      return formatEvent(updated);
    },

    async rejectEvent(id) {
      const updated = await eventsRepository.updateApprovalStatusAtomic(id, {
        nextStatus: 'REJECTED',
        requireUpcoming: false,
      });

      if (!updated) {
        const existing = await eventsRepository.findActiveById(id);
        if (!existing) {
          throw new NotFoundError('Event not found');
        }
        throw new ConflictError(`Cannot reject event in ${existing.approvalStatus} state`);
      }

      return formatEvent(updated);
    },
  };
}
