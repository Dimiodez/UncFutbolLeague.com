// These examples use fictional clubs, players and season settings.
export const workspaceExamples = {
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
      'Set midseason signings, manager releases and player self-releases to During transfer windows. Under Schedule settings, registration windows & breaks, add the dates when those moves should be allowed.'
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
