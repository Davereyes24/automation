import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getLearningLabSnapshot, type LearningLabSnapshot } from "./learning-lab.functions";

export type { LearningLabSnapshot };

export type LearningLabCourse = LearningLabSnapshot["learners"][number]["courses"][number];

export function isLearningLabCourseComplete(course: LearningLabCourse) {
  const status = course.status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return status === "completed" || status === "complete" || course.progressPct >= 100;
}

export function learningLabCourseMatches(
  course: LearningLabCourse,
  module: { title: string; url?: string | undefined },
) {
  const slug = module.url?.match(/[?&]courseid=([^&]+)/)?.[1]?.toLowerCase();
  if (slug && (course.slug.toLowerCase() === slug || course.courseId.toLowerCase() === slug)) return true;
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalize(course.title) === normalize(module.title);
}

/** Live Learning Lab course progress + attendance. Omit traineeId for own/roster scope. */
export function useLearningLab(traineeId?: string, enabled = true) {
  const run = useServerFn(getLearningLabSnapshot);
  return useQuery({
    enabled,
    queryKey: ["learning-lab", traineeId ?? "scope"],
    staleTime: 10 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    queryFn: async () => (await run({ data: { traineeId } })) as LearningLabSnapshot,
  });
}
