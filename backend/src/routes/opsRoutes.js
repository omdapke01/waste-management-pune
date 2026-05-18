import { Router } from "express";

import { getOpsSummary, listAlerts } from "../controllers/opsController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/summary", requireAuth, requireRole("Admin", "Municipal Officer"), getOpsSummary);
router.get("/alerts", requireAuth, requireRole("Admin", "Municipal Officer"), listAlerts);

export default router;
