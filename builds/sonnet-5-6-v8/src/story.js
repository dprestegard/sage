// The words of whichever side is playing. These are live bindings: they change
// when the side does, so read them when needed and never keep a copy.

import { onSide } from './side.js';

export let SLOGANS = [];
export let NIGHTS = [];
export let BOSSES = {};
export let CALLS = [];
export let MISSED = {};
export let DECISIONS = [];
export let ENDINGS = {};
export let CITY_PUNCHLINES = {};
export let PAMPHLET_LINES = [];
export let LINES = {};
export let endingFor = null;
export let pickLine = null;

onSide((side) => {
  ({
    SLOGANS, NIGHTS, BOSSES, CALLS, MISSED, DECISIONS, ENDINGS, CITY_PUNCHLINES,
    PAMPHLET_LINES, LINES, endingFor, pickLine,
  } = side.story);
});
