// Slide content for the Training Hub presentation player.
// Single source of truth lives in scripts/seed-courses.ts — importing it only
// exposes `rubricCourseModules` and `promptEngineeringCourseModules`, it never
// runs the seed itself.

export { rubricCourseModules, promptEngineeringCourseModules } from "../scripts/seed-courses";
