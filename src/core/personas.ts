import crypto from "node:crypto";
import type { CommentCategory, PersonaProfile } from "../shared/types.js";
import type { SocialPilotService } from "./service.js";
import { logAudit } from "./helpers.js";

export function listPersonas(service: SocialPilotService): PersonaProfile[] {
  return service.store.personas.list();
}

export function getDefaultPersona(service: SocialPilotService, personaId?: string): PersonaProfile {
  if (personaId) {
    const found = service.store.personas.get(personaId);
    if (found) return found;
  }
  const all = service.store.personas.list();
  const def = all.find((p) => p.isDefault) ?? all[0];
  if (!def) {
    const now = new Date().toISOString();
    return service.store.personas.create({
      id: "default-persona",
      name: "Creator",
      bio: "Independent developer sharing projects and lessons learned.",
      toneGuidelines: "Clear, technical, concise, and helpful.",
      styleExamples: [],
      projectFaq: "",
      bannedWords: [],
      autoReplyCategories: ["praise"],
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });
  }
  return def;
}

export type CreatePersonaInput = {
  name: string;
  bio?: string;
  toneGuidelines?: string;
  styleExamples?: string[];
  projectFaq?: string;
  bannedWords?: string[];
  autoReplyCategories?: CommentCategory[];
  isDefault?: boolean;
};

export function createPersona(service: SocialPilotService, input: CreatePersonaInput): PersonaProfile {
  const now = new Date().toISOString();
  const existingAll = service.store.personas.list();
  const isDefault = input.isDefault ?? existingAll.length === 0;
  if (isDefault) {
    for (const p of existingAll) {
      if (p.isDefault) {
        service.store.personas.update({ ...p, isDefault: false, updatedAt: now });
      }
    }
  }
  const created: PersonaProfile = {
    id: `persona-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name,
    bio: input.bio ?? "",
    toneGuidelines: input.toneGuidelines ?? "",
    styleExamples: input.styleExamples ?? [],
    projectFaq: input.projectFaq ?? "",
    bannedWords: input.bannedWords ?? [],
    autoReplyCategories: input.autoReplyCategories ?? ["praise"],
    isDefault,
    createdAt: now,
    updatedAt: now,
  };
  service.store.personas.create(created);
  logAudit(service.store, {
    actor: "user",
    action: "persona.create",
    platform: null,
    targetId: created.id,
    status: "ok",
    detailJson: { name: created.name, isDefault: created.isDefault },
  });
  return created;
}

export function updatePersona(
  service: SocialPilotService,
  id: string,
  patch: Partial<Omit<PersonaProfile, "id" | "createdAt">>
): PersonaProfile {
  const existing = service.store.personas.get(id);
  if (!existing) throw new Error(`Persona not found: ${id}`);
  const now = new Date().toISOString();
  if (patch.isDefault === true) {
    for (const p of service.store.personas.list()) {
      if (p.id !== id && p.isDefault) {
        service.store.personas.update({ ...p, isDefault: false, updatedAt: now });
      }
    }
  }
  const updated: PersonaProfile = {
    ...existing,
    ...patch,
    updatedAt: now,
  };
  service.store.personas.update(updated);
  logAudit(service.store, {
    actor: "user",
    action: "persona.update",
    platform: null,
    targetId: id,
    status: "ok",
    detailJson: { name: updated.name },
  });
  return updated;
}

export function deletePersona(service: SocialPilotService, id: string): { deleted: boolean; id: string } {
  const existing = service.store.personas.get(id);
  if (!existing) throw new Error(`Persona not found: ${id}`);
  const all = service.store.personas.list();
  if (all.length <= 1) {
    throw new Error("Cannot delete the last remaining persona.");
  }
  service.store.personas.delete(id);
  if (existing.isDefault) {
    const next = all.find((p) => p.id !== id);
    if (next) {
      service.store.personas.update({ ...next, isDefault: true, updatedAt: new Date().toISOString() });
    }
  }
  logAudit(service.store, {
    actor: "user",
    action: "persona.delete",
    platform: null,
    targetId: id,
    status: "ok",
    detailJson: { name: existing.name },
  });
  return { deleted: true, id };
}
