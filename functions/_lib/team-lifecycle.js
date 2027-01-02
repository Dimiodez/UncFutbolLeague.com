export const dissolutionSchema=`CREATE TABLE IF NOT EXISTS team_dissolutions(
 team_id TEXT PRIMARY KEY, name TEXT NOT NULL, actor TEXT NOT NULL,
 operation TEXT NOT NULL UNIQUE, dissolved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;
export const dissolutionKey=id=>id.startsWith('member:')?id.split(':',2).join(':'):id;
export const activeTeamSql="NOT EXISTS(SELECT 1 FROM team_dissolutions WHERE team_id=?)";

export async function readDissolutions(db){
 if(!db)return new Set();
 try{
  const {results}=await db.prepare('SELECT team_id FROM team_dissolutions').bind().all();
  return new Set(results.map(row=>row.team_id));
 }catch(error){
  if(/no such table:/.test(String(error)))return new Set();
  throw error;
 }
}

export const isDissolved=(ids,team)=>ids.has(dissolutionKey(team.id))||
 Boolean(team.remoteTeamId&&ids.has('member:'+team.remoteTeamId));

export const isDissolvedLeagueEntry=(ids,leagueId,team)=>
 Boolean(team.remoteTeamId&&ids.has('member:'+team.remoteTeamId))||
 ids.has('season:'+leagueId+':'+(team.seasonTeamKey||team.remoteTeamId));
