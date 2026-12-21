import { Router } from "express";
import { approveReview } from "../controllers/reviews.js";

const router = Router();
router.patch("/:id/approve", approveReview);
export default router;
