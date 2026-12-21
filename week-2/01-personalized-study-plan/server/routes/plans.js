import { Router } from "express";
import { listPlans, getPlan, deletePlan } from "../controllers/plans.js";
import { previewPlan, confirmPlan } from "../controllers/aiPlans.js";

const router = Router();
router.post("/preview", previewPlan);
router.post("/confirm", confirmPlan);
router.get("/", listPlans);
router.route("/:id").get(getPlan).delete(deletePlan);
export default router;
