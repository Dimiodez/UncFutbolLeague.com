# Matchday control and approved-results feed

The first release connects matchday operations and published-result consumers. It does not change which source is authorized to publish a competition, install another collector, create a queue, change player identities or migrate result storage.

## Staff workflow

Authorized League Suite owners/admins can open `/league-suite/matchday` from workspace navigation or the league centre's collection note. Competition, date, status and team-search selections are retained in the URL. Matchnight shortcuts stay above the fixture list. Refresh reads status; it never starts collection, accepts a score or publishes a result.

The server compares saved fixture calendars, archived EA match identities, pending reviews, accepted results and the competition's currently approved public feed. It distinguishes scheduled/waiting games, archived evidence, staff review, accepted comparison results not published, published games, mapping uncertainty and score differences. Public-only scores are explicitly labeled when no accepted EA comparison result exists. Manual forfeits can be accepted without an EA archive; absence of raw evidence does not undo that acceptance.

Heartbeat time, successful EA-fetch time, public-source update time and page-refresh time are displayed separately. An old EA success outside active fixtures is not automatically presented as a failed collector. Missing archive/publication reads remain visibly unverified instead of becoming successful empty results. No candidate player sheets, staff identifiers, provider credentials or raw upstream errors are exposed by the control projection.

Links open the selected competition's workshop Matches tab and fixture, the accepted-result league centre, or public schedule. Existing review/correction endpoints retain authentication, same-origin checks, revision guards, audit history and protected staff corrections.

## Shared public contract

`GET /api/league/approved?competition=s2-6v6`, `s2-10v10`, or `s1-internationals` serves only the existing approved publication source. Domestic snapshots are validated by competition and season identity; Internationals uses its existing explicit publication switch and public-data projection. Private EA results do not automatically replace VA-backed public results.

The schema retains `teams`, `standings`, `weeks`, kickoff/round fixture fields, published leaderboards and timestamps. A `publication` descriptor identifies the source and public schedule. Public schedule refresh and current pick'ems read this endpoint. Server-side domestic ballot synchronization uses the same loader; archived seasons retain their existing path. Current bot JSON-source URLs are adapted to this feed without changing stored configuration or re-registering Discord commands. The bot now accepts both the original five-field fixture format and current seven/eight-field metadata format and rejects a response for the wrong competition.

The endpoint is read-only, validates supported keys, has a short public cache and returns an error on missing/invalid data. It does not fabricate empty success or fall back to unpublished candidates. Legacy arbitrary approved JSON sources and archived bot leagues retain their prior behavior.

## Delivery and follow-up scope

Deploy the website feed before its bot client. Verify 6v6, 10v10 and International contracts on the actual production URL, ensure unauthenticated requests to the control API/page/direct assets remain denied, and compare accepted scores/statistics with the pre-deployment fingerprints. Bot source and tests must be changed through canonical GitHub, pass its full CI and deploy only the verified artifact with existing variables/bindings preserved.

Durable per-match queues, normalized result tables, broader player-identity reconciliation and automatic Worker deployment are separate follow-up phases of the approved roadmap. They are not claimed complete by this release. The existing collection timers, migrations and publication authority are unchanged.
