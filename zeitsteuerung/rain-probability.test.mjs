import assert from 'node:assert/strict';
import {rainProbability} from './rain-probability.mjs';
const hour=v=>({data:{next_1_hours:{details:{probability_of_precipitation:v}}}});
assert.equal(rainProbability(hour(0),80),0);
assert.equal(rainProbability(hour(35)),35);
assert.equal(rainProbability(hour(undefined),65),65);
assert.equal(rainProbability(hour(101)),null);
assert.equal(rainProbability(hour(null)),null);
assert.equal(rainProbability({data:{next_1_hours:{details:{precipitation_amount:0}}}}),null);
