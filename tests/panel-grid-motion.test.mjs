import test from 'node:test';
import assert from 'node:assert/strict';
import { gridRevealTiming, GRID_REVEAL_LIMITS } from '../public/panel-grid-motion.mjs';

test('all picker rows get orderly bounded reveal timing, even very long lists',()=>{
  for(const quick of [false,true])for(let columns=1;columns<=8;columns++){
    const max=quick?GRID_REVEAL_LIMITS.filterDelay:GRID_REVEAL_LIMITS.openDelay;
    const duration=quick?GRID_REVEAL_LIMITS.filterDuration:GRID_REVEAL_LIMITS.openDuration;
    for(let i=0;i<1000;i++){
      const current=gridRevealTiming(i,columns,quick);
      assert(current.delay>=0&&current.delay<=max);
      assert.equal(current.duration,duration);
      if(i+columns<1000)assert(gridRevealTiming(i+columns,columns,quick).delay>=current.delay);
    }
  }
  assert.deepEqual([0,4,8,12,16,20,24].map(i=>gridRevealTiming(i,4).delay),[0,37,74,111,148,168,168]);
});
