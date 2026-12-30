import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  darkSeerModel, darkSeerKeeper, darkSeerStockBack, wristPhysics, attachDarkSeerKeeperFollow
} from '../lib/dark-seer-keeper.mjs';
import { configureModelMerging, finalizeModelMerges, stagedMergeTarget, invisibleModel } from '../lib/model-merge.mjs';

const keeper = { id: 'game-14527', slot: 'back', model: darkSeerKeeper };
const hero = { id: 'dark_seer', model: darkSeerModel, defaultSlotModels: { back: darkSeerStockBack } };
const resource = tag => {
  const b = Buffer.alloc(17);
  b.writeUInt32LE(17);
  b.writeUInt32LE(8, 8);
  b[16] = tag;
  return b;
};

test('Keeper alone uses the canonical Dark Seer model, without altering book or default back', () => {
  const exact = { ...keeper }, other = { ...keeper, model: '/other.vmdl_c' }, stock = { ...keeper, isDefault: true };
  const h = { ...hero, items: [exact, other, stock] };
  configureModelMerging({ heroes: [h] }, { read: () => null });
  assert.equal(exact.mergeTarget, darkSeerModel);
  assert.deepEqual(exact.mergeSuppress, [darkSeerStockBack]);
  assert.equal(other.mergeTarget, undefined);
  assert.equal(stock.mergeTarget, undefined);
  const mismatch = { ...keeper };
  configureModelMerging({ heroes: [{ ...hero, defaultSlotModels: { back: 'alternate.vmdl_c' }, items: [mismatch] }] }, { read: () => null });
  assert.equal(mismatch.mergeTarget, undefined);
});

function rig(tag) {
  const b=Buffer.alloc(32);
  b.writeUInt32LE(32);
  b.writeUInt32LE(8,8);
  b.writeUInt32LE(1,12);
  b.write('PHYS',16);
  b.writeUInt32LE(8,20);
  b.writeUInt32LE(4,24);
  b.writeUInt32LE(tag,28);
  return b;
}

test('Keeper solver is embedded and the existing wrist solver stays linked', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'effect-keeper-test-'));
  try {
    const item = { ...keeper };
    const h = { ...hero, items: [item] };
    configureModelMerging({ heroes: [h] }, { read: () => null });
    const target = stagedMergeTarget(h, item);
    const files = new Map([[darkSeerModel, resource(1)], [target, rig(2)], [invisibleModel, resource(3)]]);
    const roots = [target], targets = new Set(roots), job = {};
    const calls = [];
    const builder = {
      root, store: { read: () => null },
      run: async (_, args) => {
        if (args[0] === '--capabilities') return JSON.stringify({ modelMergeV5: true, modelSoftbodyPartsV1: true });
        calls.push(args[0]);
        const req = JSON.parse(fs.readFileSync(args[1], 'utf8'));
        if (args[0] === '--merge-models') {
          assert.equal(req.hostModel, darkSeerModel);
          assert.equal(req.donors[0].sourceModel, darkSeerKeeper);
          assert.deepEqual(req.donors[0].attachmentAliases, { back: 'back', backb: 'backb' });
          assert.deepEqual(fs.readFileSync(req.donors[0].input), rig(2));
          fs.writeFileSync(req.output, rig(4));
        } else {
          assert.equal(args[0], '--model-softbody-parts');
          assert.deepEqual(fs.readFileSync(req.input), rig(2));
          fs.writeFileSync(req.output, rig(2));
          fs.copyFileSync(req.parts[0].input,req.parts[0].output);
          fs.writeFileSync(req.report, JSON.stringify({
            version:1,parts:[{nodes:20,resource:wristPhysics}]
          }));
        }
      }
    };
    await finalizeModelMerges(builder, [{ hero: h, item }], files, roots, root, 'patcher', job, targets);
    assert.deepEqual(calls, ['--merge-models', '--model-softbody-parts']);
    assert.deepEqual(files.get(darkSeerModel), rig(2));
    assert.deepEqual(files.get(darkSeerStockBack), resource(3));
    assert.deepEqual(job.keeperPhysics,{anchor:'Spine_1',controller:'back0',wristPhysics});
    assert.equal(files.has(target), false);
    assert.ok(roots.includes(wristPhysics+'_c'));
    assert.deepEqual(files.get(wristPhysics+'_c'),rig(4));
    assert.deepEqual(job.modelMerges, [{ host: darkSeerModel, donors: [target] }]);
    assert.deepEqual(fs.readdirSync(root), []);
  } finally { fs.rmSync(root, { force: true, recursive: true }); }
});

test('native following skin fails closed before touching output when not verified', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'effect-keeper-invalid-'));
  try {
    const source = path.join(root, 'keeper.vmdl_c');
    fs.writeFileSync(source, rig(1));
    const files = new Map([[darkSeerModel, rig(2)]]), roots = [], job = {};
    const builder = { root, run: async (_, args) => {
      if (args[0] === '--capabilities') return '{"modelSoftbodyPartsV1":true}';
      const req = JSON.parse(fs.readFileSync(args[1], 'utf8'));
      fs.writeFileSync(req.report, '{"version":1,"meshes":[]}');
    }};
    await assert.rejects(attachDarkSeerKeeperFollow(builder, darkSeerModel, [{ input: source, sourceModel: darkSeerKeeper }], files, roots, root, 'patcher', job), /not verified/);
    assert.deepEqual([...files], [[darkSeerModel, rig(2)]]);
    assert.deepEqual(roots, []);
    assert.deepEqual(job, {});
  } finally { fs.rmSync(root, { force: true, recursive: true }); }
});
