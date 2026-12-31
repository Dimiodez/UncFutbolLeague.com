export const otherDomesticFormat=format=>format==='6v6'?'10v10':format==='10v10'?'6v6':null;

// Only compare the two domestic formats in the same shared season.
export function domesticClubGuard(leagueId,settings,seasonId){
 const other=otherDomesticFormat(settings.format);
 const ids=[...new Set(settings.teams.map(team=>String(team.eaClubId||'')).filter(Boolean))];
 if(!other||!ids.length)return {sql:'',args:[]};
 const season=seasonId?'?':'(SELECT season_id FROM suite_planning_leagues WHERE id=?)';
 const currentSettings="COALESCE(json_extract(r.draft_json,'$.settings'),json_extract(p.payload,'$.settings'))";
 return {
  sql:` AND NOT EXISTS (
   SELECT 1 FROM suite_planning_leagues p LEFT JOIN preview_league_results r ON r.id=p.id
   JOIN json_each(${currentSettings},'$.teams') club
   WHERE p.season_id=${season} AND p.id<>? AND json_extract(r.draft_json,'$.archivedAt') IS NULL
    AND json_extract(${currentSettings},'$.format')=?
    AND CAST(json_extract(club.value,'$.eaClubId') AS TEXT) IN (SELECT value FROM json_each(?))
  )`,
  args:[seasonId||leagueId,leagueId,other,JSON.stringify(ids)]
 };
}

export async function hasDomesticClubConflict(db,guard){
 if(!guard.sql)return false;
 const result=await db.prepare('SELECT 1 AS allowed WHERE 1=1'+guard.sql).bind(...guard.args).first();
 return !result;
}

export const domesticClubConflictMessage='One of these EA clubs is already entered in the other format this season. Use a separate EA club for each league.';
