import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import conversationsRouter from "./conversations";
import messagesRouter from "./messages";
import reflectionsRouter from "./reflections";
import favoritesRouter from "./favorites";
import reactionsRouter from "./reactions";
import storiesRouter from "./stories";
import voiceRouter from "./voice";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(conversationsRouter);
router.use(messagesRouter);
router.use(reflectionsRouter);
router.use(favoritesRouter);
router.use(reactionsRouter);
router.use(storiesRouter);
router.use(voiceRouter);

export default router;
