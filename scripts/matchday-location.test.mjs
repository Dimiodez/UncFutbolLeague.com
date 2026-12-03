import test from 'node:test';
import assert from 'node:assert/strict';
import {matchingEditableWeek, matchdayLocation, matchdayReturn, matchdayReviewLink, readMatchdayLocation} from '../league-suite-assets/matchday-location.js';

test('fixture review carries the Matchday filters back, including an explicit all-dates choice',()=>{
  const state={id:'league-a',date:'',status:'attention',search:'Milan & Palace'};
  const href=matchdayReviewLink('/league-suite?league=league-a&section=matches&fixture=f1&date=2026-12-03',state,'f1');
  const url=new URL(href,'https://www.uncfutbolleague.com');
  assert.equal(url.searchParams.get('date'),'2026-12-03');
  assert.equal(url.searchParams.get('matchdayDate'),'');
  assert.equal(matchdayReturn(url.searchParams),matchdayLocation(state));
  assert.deepEqual(readMatchdayLocation(new URL(matchdayReturn(url.searchParams),url).searchParams),state);
  assert.equal(matchdayReviewLink('//other.example/?league=league-a',state,'f1'),'#');
  assert.equal(matchdayReturn(new URLSearchParams({return:'//other.example'})),null);
});

test('calendar editor prefills only when the selected date has exactly one editable matchday',()=>{
  const weeks=[{week:7,date:'2026-12-03'},{week:8,date:'2026-12-10'},{week:9,date:'2026-12-10'}];
  assert.equal(matchingEditableWeek(weeks,'2026-12-03'),7);
  assert.equal(matchingEditableWeek(weeks,'2026-12-10'),null);
  assert.equal(matchingEditableWeek(weeks,'2026-12-17'),null);
  assert.equal(matchingEditableWeek(weeks,''),null);
  const centralKickoff={week:10,date:'Friday, December 4, 2026',scheduledAt:Date.parse('2026-12-04T04:30:00Z')/1000,rounds:[{offset:0},{offset:1800}]};
  assert.equal(matchingEditableWeek([centralKickoff],'2026-12-03','America/Chicago'),10);
});
