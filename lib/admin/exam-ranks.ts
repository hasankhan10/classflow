import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * Computes tie-aware Final Exam ranks (keyed by `${groupId}:${studentId}`)
 * using the latest academic session in each batch where all 3 exams
 * (term1, term2, term3) are saved in `public.marksheets`.
 */
export async function computeFinalExamRanks(
  admin: SupabaseClient<Database>,
  groupIds?: string[]
): Promise<Record<string, number>> {
  let query = admin
    .from("marksheets")
    .select("student_id, group_id, session, term, total_obtained, total_max");

  if (groupIds && groupIds.length > 0) {
    query = query.in("group_id", groupIds);
  }

  const { data, error } = await query;
  if (error || !data || data.length === 0) return {};

  // Group rows by group_id -> session -> student_id
  const byGroup = new Map<
    string,
    Map<string, Map<string, { terms: Set<string>; total: number; max: number }>>
  >();

  for (const row of data) {
    let sessMap = byGroup.get(row.group_id);
    if (!sessMap) {
      sessMap = new Map();
      byGroup.set(row.group_id, sessMap);
    }
    let stuMap = sessMap.get(row.session);
    if (!stuMap) {
      stuMap = new Map();
      sessMap.set(row.session, stuMap);
    }
    const bucket = stuMap.get(row.student_id) ?? {
      terms: new Set<string>(),
      total: 0,
      max: 0,
    };
    bucket.terms.add(row.term);
    bucket.total += Number(row.total_obtained) || 0;
    bucket.max += Number(row.total_max) || 0;
    stuMap.set(row.student_id, bucket);
  }

  const ranks: Record<string, number> = {};

  byGroup.forEach((sessMap, gId) => {
    const sessionsDesc = Array.from(sessMap.keys()).sort((a, b) =>
      b.localeCompare(a)
    );
    for (const sess of sessionsDesc) {
      const stuMap = sessMap.get(sess)!;
      const completed = Array.from(stuMap.entries())
        .filter(([, v]) => v.terms.size === 3)
        .map(([studentId, v]) => ({
          studentId,
          total: v.total,
          pct: v.max > 0 ? Math.round((v.total / v.max) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.total - a.total || b.pct - a.pct);

      if (completed.length === 0) continue;

      let prevTotal = -1;
      let prevPct = -1;
      let rank = 0;
      completed.forEach((item, idx) => {
        if (item.total !== prevTotal || item.pct !== prevPct) {
          rank = idx + 1;
          prevTotal = item.total;
          prevPct = item.pct;
        }
        ranks[`${gId}:${item.studentId}`] = rank;
      });
      break;
    }
  });

  return ranks;
}
