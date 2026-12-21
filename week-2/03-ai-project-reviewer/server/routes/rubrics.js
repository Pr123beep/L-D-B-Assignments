import { Router } from "express";
import { createRubric, listRubrics } from "../controllers/rubrics.js";

const router = Router();
router.route("/").get(listRubrics).post(createRubric);
export default router;
