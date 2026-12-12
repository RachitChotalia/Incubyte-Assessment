export function createAdminController({ adminService }) {
  return {
    async listAdmins(_req, res) {
      const admins = await adminService.listAdmins();
      return res.status(200).json({ admins });
    },

    async approveAdmin(req, res) {
      const user = await adminService.approveAdmin(req.validated.params.id);
      return res.status(200).json({ user });
    },

    async rejectAdmin(req, res) {
      const user = await adminService.rejectAdmin(req.validated.params.id);
      return res.status(200).json({ user });
    },
  };
}
