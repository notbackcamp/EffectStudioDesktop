import fs from 'node:fs';
import path from 'node:path';
import {hasEmbeddedSequence, wearableActivityRules} from './activity-corrections.mjs';
import {itemActivityRules} from './hero-activities.mjs';

// A modifier can belong to the wearable's own ASEQ rather than the hero.
export async function tryItemActivities(builder, hero, item, files, target, dir, executable, job, rules) {
  const bytes=files.get(target);
  if (!rules.length || item.isDefault || item.setEntity || item.slot==='hero_base' ||
      item.spectreTemplate || !hasEmbeddedSequence(bytes)) return [];
  const input=path.join(dir,'optional-item.vmdl_c'), output=input+'.out.vmdl_c',
    manifest=input+'.json', report=output+'.activities.json';
  try {
    fs.writeFileSync(input,bytes);
    fs.writeFileSync(manifest,JSON.stringify({input,output,model:item.model,rules,
      knownModifiers:[...new Set(rules.map(r=>r.modifier))]}));
    await builder.run(executable,['--activity-rules',manifest],{cwd:builder.root});
    const details=JSON.parse(fs.readFileSync(report));
    const seq=details.reports.find(r=>r.block==='ASEQ');
    if (!seq?.selected) return [];
    files.set(target,fs.readFileSync(output));
    (job.activityReports??=[]).push({model:target,...details});
    return rules.map(r=>r.modifier).filter(m=>!seq.missing.includes(m));
  } catch(error) {
    (job.warnings??=[]).push('Item animation fallback failed ('+hero.id+' / '+item.id+'): '+error.message);
    return [];
  } finally {for(const f of [input,output,manifest,report])fs.rmSync(f,{force:true})}
}
export function extraItemRules(item,plan){
  if(wearableActivityRules(item,plan).length)return [];
  return itemActivityRules(item).filter(r=>r.modifier && r.asset);
}
export function splitDiagnostics(job, hero, item, native, plan) {
  const rules=[...(plan?.rules??[]), ...wearableActivityRules(item,plan)];
  const warnings=[];
  for(const message of native.unsupported??[]){
    if(message.startsWith('shared item projectile: ')){
      (job.stockProjectiles??=[]).push({hero:hero.id,item:item.id,detail:message});
      continue;
    }
    if(message.startsWith('activity: ')){
      if(plan?.modifiers?.some(m=>message==='activity: ALL → '+m)||
         rules.some(r=>message==='activity: '+r.asset+' → '+r.modifier))continue;
      if(/^activity: [\w]+ → [\w]+$/.test(message)){
        (job.animationFallbacks??=[]).push({hero:hero.id,item:item.id,modifier:message.split(' → ')[1]});
        continue;
      }
    }
    warnings.push(message);
  }
  return warnings;
}
