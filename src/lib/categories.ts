export const STORY_CATEGORIES = [
  "environment",
  "health",
  "justice",
  "migration",
  "politics",
  "technology",
] as const;

export type StoryCategory = (typeof STORY_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<StoryCategory, string> = {
  environment: "Environment",
  health: "Health",
  justice: "Justice",
  migration: "Migration",
  politics: "Politics",
  technology: "Technology",
};
