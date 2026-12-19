import type {
PersonaProfile
} from "../../api";

export interface PersonaFormState {
  name: string;
  bio: string;
  toneGuidelines: string;
  projectFaq: string;
  styleExamplesText: string;
  bannedWordsText: string;
  autoReplyCategoriesText: string;
  isDefault: boolean;
}

export function toPersonaForm(p: PersonaProfile): PersonaFormState {
  return {
    name: p.name,
    bio: p.bio,
    toneGuidelines: p.toneGuidelines,
    projectFaq: p.projectFaq,
    styleExamplesText: p.styleExamples.join("\n"),
    bannedWordsText: p.bannedWords.join(", "),
    autoReplyCategoriesText: p.autoReplyCategories.join(", "),
    isDefault: p.isDefault,
  };
}

export function emptyPersonaForm(): PersonaFormState {
  return {
    name: "",
    bio: "",
    toneGuidelines: "",
    projectFaq: "",
    styleExamplesText: "",
    bannedWordsText: "",
    autoReplyCategoriesText: "praise, question",
    isDefault: false,
  };
}

export function parsePersonaForm(form: PersonaFormState): Omit<PersonaProfile, "id"> {
  return {
    name: form.name.trim(),
    bio: form.bio.trim(),
    toneGuidelines: form.toneGuidelines.trim(),
    projectFaq: form.projectFaq.trim(),
    styleExamples: form.styleExamplesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    bannedWords: form.bannedWordsText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean),
    autoReplyCategories: form.autoReplyCategoriesText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean),
    isDefault: form.isDefault,
  };
}
