CREATE OR REPLACE FUNCTION public.get_my_ranking()
 RETURNS TABLE(id uuid, username text, xp integer, relative_position integer, percentile integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH eligible AS (
    SELECT r.trainee_id AS id,
           COALESCE(
             NULLIF(btrim(t.username), ''),
             NULLIF(
               btrim(
                 split_part(btrim(t.full_name), ' ', 1) ||
                 CASE
                   WHEN split_part(btrim(t.full_name), ' ', 2) <> ''
                     THEN ' ' || left(split_part(btrim(t.full_name), ' ', 2), 1) || '.'
                   ELSE ''
                 END
               ),
               ''
             ),
             'Doer'
           ) AS username,
           r.xp,
           row_number() OVER (ORDER BY r.xp DESC, r.trainee_id) AS rank_number,
           count(*) OVER () AS total,
           r.user_id
    FROM public.ranking_entries r
    JOIN public.trainees t ON t.id = r.trainee_id
    WHERE r.active
  ), mine AS (
    SELECT rank_number, total FROM eligible WHERE user_id = auth.uid()
  )
  SELECT e.id,
         e.username,
         e.xp,
         (e.rank_number - COALESCE((SELECT rank_number FROM mine), e.rank_number))::integer AS relative_position,
         GREATEST(
           1,
           CEIL(
             (COALESCE((SELECT rank_number FROM mine), e.total)::numeric
               / NULLIF(e.total, 0)) * 100
           )::integer
         ) AS percentile
  FROM eligible e
  WHERE auth.uid() IS NOT NULL
    AND (
      e.rank_number <= 25
      OR e.user_id = auth.uid()
      OR e.rank_number BETWEEN COALESCE((SELECT rank_number FROM mine), 0) - 2
                           AND COALESCE((SELECT rank_number FROM mine), 0) + 2
    )
  ORDER BY e.rank_number;
$function$;
