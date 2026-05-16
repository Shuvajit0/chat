import { Router, type IRouter } from "express";
import healthRouter from "./health";
import anthropicRouter from "./anthropic";
import botsRouter from "./bots";
import promptsRouter from "./prompts";
import searchRouter from "./search";
import ogRouter from "./og";
import speechToTextRouter from "./speechToText";
import extractRouter from "./extract";
import sessionsRouter from "./sessions";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(anthropicRouter);
router.use(botsRouter);
router.use(promptsRouter);
router.use(searchRouter);
router.use(ogRouter);
router.use(speechToTextRouter);
router.use(extractRouter);
router.use(sessionsRouter);

export default router;
