CREATE UNIQUE INDEX IF NOT EXISTS member_application_linked_club ON member_team_applications(league_id,ea_club_id) WHERE ea_club_id<>'' AND status IN ('pending','approved');
DROP INDEX IF EXISTS member_application_club;
