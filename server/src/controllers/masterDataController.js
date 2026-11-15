// The six master-data resources (SDLC §15) share the same three actions, so one factory builds
// their controllers. Each reads validated input, calls one service, and returns { data }.
export function masterDataController(service) {
  return {
    async list(req, res) {
      const { items, meta } = await service.list(req.validatedQuery);
      res.json({ data: items, meta });
    },

    async create(req, res) {
      const data = await service.create(req.validated, req.user);
      res.status(201).json({ data });
    },

    async update(req, res) {
      const data = await service.update(req.validatedParams.id, req.validated, req.user);
      res.json({ data });
    },

    async get(req, res) {
      const data = await service.get(req.validatedParams.id, req.user);
      res.json({ data });
    },
  };
}
