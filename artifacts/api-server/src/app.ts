import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { authMiddleware } from "./middlewares/authMiddleware";
import { rateLimitMiddleware } from "./middlewares/rateLimitMiddleware";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ credentials: true, origin: true }));
app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(authMiddleware);
app.use(rateLimitMiddleware);

app.use("/api", router);

// Global error handler
app.use((err: any, req: any, res: any, next: any) => {
  logger.error(err, "Unhandled error");
  if (!res.headersSent) {
    res.status(500).json({
      error: "Internal server error",
      requestId: req.id,
    });
  }
});

export default app;
