export const skillLevels = ["beginner", "intermediate", "advanced", "competitive"] as const;
export type SkillLevel = (typeof skillLevels)[number];
