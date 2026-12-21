import { Router } from "express";
import { createProfile, listProfiles, listReviews, listPracticeSets } from "../controllers/profiles.js";

const router = Router();
router.route("/").get(listProfiles).post(createProfile);
router.get("/:id/reviews", listReviews);
router.get("/:id/practice-sets", listPracticeSets);
export default router;
