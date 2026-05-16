import { Router, type Request, type Response } from "express";

const router = Router();

router.get("/auth/user", (req: Request, res: Response) => {
  res.json({ user: req.isAuthenticated() ? req.user : null });
});

export default router;
