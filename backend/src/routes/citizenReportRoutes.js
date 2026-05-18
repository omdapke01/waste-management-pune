import { Router } from "express";

import {
  createCitizenReport,
  createManualAlert,
  listCitizenReports
} from "../controllers/citizenReportController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.post("/", requireAuth, requireRole("Citizen", "Municipal Officer", "Admin"), createCitizenReport);
router.get("/", requireAuth, requireRole("Municipal Officer", "Admin"), listCitizenReports);
router.post("/alerts/manual", requireAuth, requireRole("Municipal Officer", "Admin"), createManualAlert);

export default router;
