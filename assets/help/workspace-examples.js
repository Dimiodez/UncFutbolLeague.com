// These examples use fictional clubs, players and season settings.
export const workspaceExamples = {
  's3-open': {
    "title": "Open Spring Sixes for Season 3 applications",
    "steps": [
      "In League Suite, choose Create league. Select UFL Season 3, name the 6v6 competition and review its roster limits, points, matchnights and time zone. Create it, then reopen it from the shared competition list.",
      "In Teams, open Import teams from a previous season. Select the returning clubs, verify their EA club IDs and save the changes for all admins. Their new season rosters start empty. In Season teams and rosters, select Load season teams, choose North FC and assign its registered manager.",
      "In Member team registration, choose Set up member team registration. In My Teams, pick Spring Sixes under Saved league, choose Open to member applications and select Save registration. Check that the registration window includes today and that the league reads Accepting applications.",
      "On the league overview, open Publish season & opening checklist and review the checks. Choose Publish as active season when it is ready to appear on the public site. Open Season in a signed-out window. Check the season, format, registration status and application link. A manager signs in to finish the application.",
      "Review new club applications in My Teams. After approval, return to Teams, refresh approved member teams and add the approved club to the draft before generating fixtures. Repeat for the 10v10 competition with its own schedule and roster limits."
    ],
    "image": "s3-open-registration",
    "caption": "My Teams shows the saved Spring Sixes league, its application status and the control staff use to open registration."
  },
  's3-manager': {
    "title": "Bring a returning club or register East FC for the first time",
    "steps": [
      "Returning manager: sign in to My Teams and find the assigned Season 3 club. Check the format and open its private Team Hub. If only the old season appears, ask an admin to check your assignment on the imported club before creating another team.",
      "New manager: use the application link on the competition’s Season page. In My Teams, create East FC, select Spring Sixes and choose Apply to league. Check the application status here until staff approve it. Before the season starts, open Link or change EA club, search for the in-game club and select Link club beside the correct name and ID.",
      "Once the application is approved, choose East FC’s hub for that format and send Alex its signup link. If you also manage a club in the other format, open that club’s Team Hub to create its own signup link. Alternatively, Alex can open My Teams, choose Find a team to join and request East FC. For a request, open Player join requests in East FC’s hub, check the Discord username and approve it.",
      "Verify the handoff: reopen East FC’s hub and look for Alex in the registered squad. Alex should see East FC in My Teams with player access. Staff can confirm the same name in League Suite under Season teams and rosters → Load season teams → East FC. Managers count toward the season’s roster limit. The defaults are 8 total for 6v6 and 14 for 10v10."
    ],
    "image": "s3-manager-apply",
    "caption": "East FC has linked EA club 103 and selected Spring Sixes. Apply to league submits the team for staff review."
  },
  's3-join-help': {
    "title": "Alex requested North FC but cannot open or edit the hub",
    "steps": [
      "Wrong Discord account or team: Alex opens Account, checks the username and signs in with the account used for registration. In My Teams, match the club, division and season. A player can read the private hub. An admin assigns the manager role if Alex is responsible for edits.",
      "Awaiting manager review: Alex checks Find a team to join. The assigned North FC manager opens Player join requests, verifies Alex’s username and approves. Alex refreshes My Teams. Withdraw request is for a request sent to the wrong team.",
      "Expired or replaced signup link: the manager creates a fresh link in the correct hub. Alex opens the entire link and confirms the team after signing in. A pending team application is a separate staff decision: the manager checks Team registration & management.",
      "Full roster or closed signing window: the manager checks the season maximum and asks staff to verify the dates and signing rules. Already playing for another team in the competition: ask staff to review the existing assignment and transfer eligibility. Staff must review removed access before the player can rejoin.",
      "If it still fails, give staff the Discord username, club, format, season and exact message. Staff check the official season roster and assignment. Keep signup links private."
    ],
    "image": "s3-request-status",
    "caption": "Alex sees Awaiting manager review for North FC. The assigned manager handles this request in North FC’s private hub."
  },
  's3-recover': {
    "title": "Review a suspected disconnect and find the completed game",
    "steps": [
      "Before kickoff, manage the correct Season 3 league and verify shared collection is enabled. Select Check EA feeds, then expand Collection status & diagnostics. Check both clubs’ registered EA IDs and their latest feed checks. Feed verified means history is reachable even when it contains zero recent friendlies.",
      "On matchnight, open Schedule & results → Match centre. Select the date, round and opponent. Expand that fixture and select Search EA history. This searches the available history for meetings between those registered clubs, including other dates.",
      "Zero records: check the two IDs, whether the match was a friendly, and the date and time actually played. Recheck the feeds and search while both clubs’ recent history is available. If the record is still missing, leave the fixture unresolved and give staff the pair, kickoff with time zone and available match evidence.",
      "One suspicious record: a 0–3 with player stats from only one side can follow a disconnect. Confirm whether regulation finished, a restart occurred or overtime followed. The score alone does not establish a forfeit.",
      "Multiple records: in this example the 9:08 PM 0–3 has one team’s stats. The 9:29 PM 0–0 has six player rows for each side. Select each candidate to inspect its score and rows. If the managers confirm the later game completed at 0–0, verify the finish type before accepting that record. Leave it under review if the evidence disagrees.",
      "After acceptance, open the active competition’s public fixtures, standings and player stats. Verify that the correct fixture appears once, each club’s played count increased by one and the appearances belong to the selected game."
    ],
    "image": "s3-ea-candidates",
    "caption": "Search EA history returns two sample games for the same clubs. Compare the time, score and player rows before choosing a record."
  },
  's3-emergency': {
  "title": "Move East FC vs North FC to Tuesday",
  "steps": [
    "In League Suite, manage the Season 3 competition and open Schedule & results → Reschedule fixtures. Use the league time zone shown in the editor.",
    "Choose One fixture. Select Round 2 · East FC vs North FC and change Thursday, January 7 at 9:30 PM Eastern to Tuesday, January 5 at 9:30 PM. The other Thursday games keep their kickoffs.",
    "For a league-wide delay, choose Remaining league schedule instead. Enter 7 to move upcoming games one week later, or −2 to bring them forward two days. The editor skips past kickoffs and fixtures with saved or pending results. It checks each club’s kickoff spacing.",
    "Select Preview changes. Review the affected fixtures and the Pick’ems deadline for each gameweek. An open ballot locks at the earliest kickoff in its gameweek. A ballot that has closed stays closed. Select Publish schedule change when the preview is correct.",
    "Reload the calendar. For the active competition, open its public Schedule & results and Pick’ems. In this example, the Tuesday fixture is still in Gameweek 1 and the ballot now locks Tuesday at 9:30 PM Eastern. Share the confirmed time with both managers."
  ],
  "image": "s3-reschedule-preview",
  "caption": "Sample Season 3 preview. East FC vs North FC moves to Tuesday. The Gameweek 1 ballot moves with the new first kickoff."
},
  create: {
    title: 'Check Spring Sixes before creating it',
    steps: [
      'On Review, check that Spring Sixes is in UFL Season 3 and uses the 6v6 format.',
      'Read the matchnights summary. For a Thursday doubleheader starting January 7 at 9 PM Eastern, check the start date, time zone and 30-minute spacing.',
      'If a value is wrong, use Edit beside that section. Return to Review before creating the league.'
    ],
    image: 'suite-review', caption: 'The review groups league details, playing rules and matchnights, each with an Edit button.'
  },
  settings: {
    title: 'Set different points for regulation and overtime wins',
    steps: [
      'For this example, choose 3/2/1/0. A regulation win earns three points. An overtime winner earns two and the losing side earns one.',
      'Enter 3 for the forfeit win score and 24 for the player stats lock. The 24 hours start when the accepted result is first posted. Staff can still correct stats afterward.'
    ],
    image: 'suite-scoring', caption: 'The Spring Sixes example uses overtime scoring, a 3–0 forfeit and a 24-hour player stats lock.'
  },
  registration: {
    title: 'Keep midseason roster moves inside a transfer window',
    steps: [
      'For Spring Sixes, set a minimum of three players and a maximum of eight. Players can join during initial registration.',
      'Set midseason signings, manager releases and player self-releases to During transfer windows. Under Schedule & results, open Schedule settings, registration windows & breaks. For a transfer window, enter a start and end date or a start and length. Open Signing and release options for this window to give it different rules, then save.'
    ],
    image: 'suite-transfers', caption: 'Season roster rules give signings, manager releases and player self-releases separate controls.'
  },
  'find-fixture': {
    title: 'Find North FC’s second game on January 7',
    steps: [
      'Open Schedule & results, choose Match centre and select January 7. North FC faces West FC in Round 1 and East FC in Round 2.',
      'Expand East FC vs North FC for the second fixture. Pending means it is still awaiting a result. Check the round and both clubs before reviewing an EA record.'
    ],
    image: 'suite-night', caption: 'Four fixtures share January 7. The round and opponent distinguish North FC’s two games.'
  },
  'award-admin': {
    title: 'Build the January 14 weekly shortlist',
    steps: [
      'In TOTW / TOTS, choose TOTW and Gameweek 2 · Jan 14. Set Minimum appearances to 1 if a single appearance qualifies a player that week.',
      'Select Apply lineup settings, then review the ratings for that gameweek. For a whole-season selection, change Award to TOTS.'
    ],
    image: 'suite-awards', caption: 'The award filters show TOTW, Gameweek 2, a 3-4-3 and one minimum appearance.'
  },
  hubs: {
    title: 'One account, two different team roles',
    steps: [
      'In the Team Hub chooser, North FC is marked Assigned manager in 6v6. Open North FC to edit its playbook.',
      'East FC is marked Team member · read-only in 10v10. Open East FC to read its saved plan.'
    ],
    image: 'hub-chooser', caption: 'Each team link shows the season, division and access for this account.'
  },
  tactics: {
    title: 'Keep one plan for attacking and another for defending',
    steps: [
      'In North FC’s Tactical boards, select Wide outlet to open the attacking 4-3-3. Select Protect the lead to open the defending 4-4-2.',
      'To create your own, choose + New game plan, give it a name and choose its phase and formation. Select Save playbook so players can open it.'
    ],
    image: 'hub-plans', caption: 'The board list shows Wide outlet and Protect the lead. The Situation filter narrows the list by phase.'
  },
  'draw-run': {
    title: 'Show Alex where to go when the striker receives the ball',
    steps: [
      'Open Wide outlet. Put Alex at left wing and Casey at striker using the squad and pitch position controls.',
      'Select Draw a run, then tap the start and end points along the left side of the pitch. Check the arrow direction and select Save playbook.'
    ],
    image: 'hub-pitch', caption: 'The dashed yellow run points up the left flank. Alex, Casey and Jordan occupy three positions.'
  },
  'position-note': {
    title: 'Give the left winger a specific trigger',
    steps: [
      'Select Alex’s left-wing position on the pitch, then open the Position tab for LW-1.',
      'In Position instructions enter “Stay wide until Casey receives the ball, then run behind the fullback.” Save the playbook. Alex can open that position to read the instruction before kickoff.'
    ],
    image: 'hub-instructions', caption: 'The position instruction tells Alex both when to move and where to run.'
  },
  transfer: {
    title: 'Release Casey from a season roster',
    steps: [
      'Open North FC as its manager. Expand Roster moves and choose Release Casey. Check the team and player in the confirmation.',
      'Confirm only when Casey is leaving the roster. If the season’s release window or minimum roster blocks the move, check the rule with staff. To change Casey’s spot in a lineup, edit the tactical board.'
    ],
    image: 'hub-roster-moves', caption: 'The manager sees a separate Release button for each registered player.'
  }
};
