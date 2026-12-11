import { Prisma } from '@prisma/client';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/AppError.js';
import { createEventsRepository } from './events.repository.js';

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
      if (includePast && currentUser?.role !== 'ADMIN') {
        throw new ForbiddenError('Only admins can view past events');
      }
      const events = await eventsRepository.findMany({ includePast });
      return events.map(formatEvent);
    },

    async searchEvents(filters = {}) {
      const events = await eventsRepository.findMany({
        includePast: false,
        filters,
      });
      return events.map(formatEvent);
    },

    async getEventById(id) {
      const event = await eventsRepository.findActiveById(id);
      if (!event) {
        throw new NotFoundError('Event not found');
      }
      return formatEvent(event);
    },

    async createEvent(data) {
      await assertUniqueEventCode(data.eventCode);

      try {
        const created = await eventsRepository.create(data);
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
  };
}
