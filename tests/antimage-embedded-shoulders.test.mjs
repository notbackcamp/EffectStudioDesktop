import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {configureModelMerging, finalizeModelMerges, stagedMergeTarget} from '../lib/model-merge.mjs';

test('real Anti-Mage shoulder layout remaps Survivor onto animated canonical bones before the slot pass', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-am-shoulder-'));
  try {
    const h={id:'antimage',model:'models/heroes/antimage/antimage.vmdl_c',
      embeddedWearableSlots:['shoulder'],defaultSlotModels:{armor:'models/heroes/antimage/antimage_chest.vmdl_c'}};
    const donor='models/items/antimage/god_eater_shoulder/god_eater_shoulder.vmdl_c';
    for (const model of [donor,'models/items/antimage/distinguished_conscript_shoulder/distinguished_conscript_shoulder.vmdl_c']){
      const item={id:'shoulder',slot:'shoulder',model};h.items=[item];
      configureModelMerging({heroes:[h]},{read:()=>null});
      assert.equal(item.mergeTarget,h.model);
      const bytes=Buffer.alloc(17);bytes.writeUInt32LE(17);bytes.writeUInt32LE(8,8);
      const target=stagedMergeTarget(h,item);
      const files=new Map([[target,bytes],[h.model,bytes]]);
      let calls=0;
      await finalizeModelMerges({root:dir,store:{read:()=>null},run:async(_,args)=>{
        if(args[0]==='--capabilities')return JSON.stringify({modelMergeV2:true,modelMergeV4:true,modelMergeV5:true,modelMergeWornSlotsV1:true});
        const m=JSON.parse(fs.readFileSync(args[1]));
        assert.equal(m.hostModel,h.model);assert.deepEqual(m.wornSlots,['shoulder']);
        assert.equal(m.donors[0].matchBoneCase,model===donor);
        fs.writeFileSync(m.output,bytes);calls++;
      }},[{hero:h,item}],files,[],dir,'patcher',{});
      assert.equal(calls,1);
    }
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
