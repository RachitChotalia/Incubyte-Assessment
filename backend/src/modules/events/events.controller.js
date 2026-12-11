export function createEventsController({ eventsService }) {
  return {
    async list(req, res) {
      const events = await eventsService.listEvents(req.validated.query, req.user);
      return res.status(200).json({ events });
    },

    async search(req, res) {
      const events = await eventsService.searchEvents(req.validated.query);
      return res.status(200).json({ events });
    },

    async getById(req, res) {
      const event = await eventsService.getEventById(req.validated.params.id);
      return res.status(200).json({ event });
    },

    async create(req, res) {
      const event = await eventsService.createEvent(req.validated.body);
      return res.status(201).json({ event });
    },

    async update(req, res) {
      const event = await eventsService.updateEvent(
        req.validated.params.id,
        req.validated.body,
      );
      return res.status(200).json({ event });
    },

    async remove(req, res) {
      const event = await eventsService.deleteEvent(req.validated.params.id);
      return res.status(200).json({
        message: 'Event deleted successfully',
        event,
      });
    },

    async addSeats(req, res) {
      const event = await eventsService.addSeats(
        req.validated.params.id,
        req.validated.body.seats,
      );
      return res.status(200).json({ event });
    },
  };
}
