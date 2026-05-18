import { Router } from "express";

import { requireAuth, requireRole } from "../middleware/auth.js";

export const createSystemRoutes = (cronRunner) => {
  const router = Router();

  router.post("/run-daily-risk-check", requireAuth, requireRole("Admin", "Municipal Officer"), async (_req, res) => {
    await cronRunner();
    return res.status(200).json({ message: "Daily risk check executed." });
  });

  return router;
};
