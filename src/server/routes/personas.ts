import type { Hono } from "hono";
import type { SocialPilotService } from "../../core/service.js";
import { PersonaCreateSchema, PersonaUpdateSchema } from "../schemas.js";
import { parseBody, isNotFoundError } from "./http.js";

export function registerPersonasRoutes(app: Hono, service: SocialPilotService): void {
  app.get("/api/personas", (c) => c.json(service.listPersonas()));

  app.post("/api/personas", async (c) => {
    const parsed = await parseBody(c, PersonaCreateSchema, "persona payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(service.createPersona(parsed.data), 201);
  });

  app.patch("/api/personas/:id", async (c) => {
    const parsed = await parseBody(c, PersonaUpdateSchema, "persona patch");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.updatePersona(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.delete("/api/personas/:id", (c) => {
    try {
      return c.json(service.deletePersona(c.req.param("id")));
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : String(err) },
        isNotFoundError(err) ? 404 : 400
      );
    }
  });
}
