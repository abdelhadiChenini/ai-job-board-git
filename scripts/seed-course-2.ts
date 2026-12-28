// Seeds ONLY Course 2 ("Prompt Engineering & LLM Output Direction").
//
// Non-destructive: the course is upserted by its unique title — existing rows
// are updated in place and nothing is ever deleted. This script touches ONLY
// the `Course` table for Course 2; it does NOT touch Course 1, users,
// userProgress, job offers, assessment tracks, or any other table.
//
// Run directly with: npx tsx scripts/seed-course-2.ts
// Importing this file only exposes the data — the runner fires only when the
// file itself is executed.

import { PrismaClient } from "@prisma/client";
import { promptEngineeringCourseModules } from "./seed-courses";

export const COURSE_2_TITLE = "Prompt Engineering & LLM Output Direction";

export async function seedCourse2(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const data = {
      modules: promptEngineeringCourseModules,
      steps: promptEngineeringCourseModules.length,
      duration: "10 min",
    };

    await prisma.course.upsert({
      where: { title: COURSE_2_TITLE },
      update: data,
      create: {
        title: COURSE_2_TITLE,
        category: "LEARNING PATH",
        description:
          "Learn advanced techniques for structuring system prompts, chaining thoughts, and mitigating hallucinations in frontier models.",
        skills: ["Prompt Engineering", "LLM Alignment", "Chain-of-Thought", "Output Control"],
        published: true,
        ...data,
      },
    });

    const slideCount = promptEngineeringCourseModules.reduce(
      (total, mod) => total + mod.slides.length,
      0
    );
    console.log(
      `[seed-course-2] "${COURSE_2_TITLE}" -> ${promptEngineeringCourseModules.length} modules, ${slideCount} slides (steps: ${data.steps})`
    );
  } finally {
    await prisma.$disconnect();
  }
}

// Runs only when this file is the process entry point.
const invokedDirectly =
  (typeof require !== "undefined" && require.main === module) ||
  (process.argv[1] ?? "").replace(/\\/g, "/").includes("scripts/seed-course-2");

if (invokedDirectly) {
  seedCourse2().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
