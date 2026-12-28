-- Apply to LEAGUE_SUITE_DB.
CREATE TABLE IF NOT EXISTS suite_planning_seasons (
 id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
 revision INTEGER NOT NULL DEFAULT 1, updated_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS suite_planning_leagues (
 id TEXT PRIMARY KEY, season_id TEXT NOT NULL REFERENCES suite_planning_seasons(id),
 name TEXT NOT NULL COLLATE NOCASE, payload TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
 updated_by TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(season_id,name)
);
INSERT OR IGNORE INTO suite_planning_seasons(id,name,updated_by) VALUES ('season-3','UFL Season 3','setup');
