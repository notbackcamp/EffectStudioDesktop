using System.Numerics;
using System.Text.Json;
using ValveKeyValue;
using ValveResourceFormat;
using ValveResourceFormat.Blocks;
using ValveResourceFormat.ResourceTypes;
using ValveKeyValue.KeyValues3;

// Keep the visible economy slot as the launcher but use the actual animated parent for skinning.
// Valve uses parent in comparable native wearable configurations. A preview-local self CP is not the live hero.
internal static class PrimalAnchors {
    internal record Part(string Input,string Output,string? SnapshotName,string? SnapshotFile,string? OriginalSnap);
    internal record Request(string Model,string Mode,Part[] Particles);
    static KVObject A(IEnumerable<KVObject> a)=>KVObject.Array(a);
    static KVObject R(params (string,KVObject)[] v){var r=KVObject.Collection();foreach(var (k,x) in v)r[k]=x;return r;}
    static string Class(KVObject k)=>k.TryGetValue("_class",out var c)?c.ToString(null):"";

    // A native skinning snapshot, NOT a static CP-local point cloud.
    static void WriteCloud(string file,Vector3[] pos,Vector3[]? normals,string joint) {
        if(pos.Length==0||pos.Length>100000||normals!=null&&normals.Length!=pos.Length)
            throw new InvalidDataException("Invalid native cosmetic point cloud");
        KVObject Attr(string name,string type,int offset,int stride)=>R(("name",new KVObject(name)),("type",new KVObject(type)),("data_offset",new KVObject(offset)),("data_size",new KVObject(pos.Length*stride)));
        var attrs=A(new[]{Attr("position","float3",0,12)});int offset=pos.Length*12;
        if(normals!=null){attrs.Add(Attr("normal","float3",offset,12));offset+=pos.Length*12;}
        attrs.Add(Attr("skinning","skinning",offset,24));
        var data=R(("num_particles",new KVObject(pos.Length)),("attributes",attrs),("string_list",A(new[]{new KVObject(""),new KVObject(joint)})));
        var kv=new BinaryKV3(data,new KV3ID("generic",new Guid("7412167c-06e9-4698-aff2-e63eb59037e7")),BlockType.DATA){Resource=null!};
        var b=HeroActivityRules.SerializeActivity(kv,4);int second=(48+b.Length+7)&~7,len=offset+pos.Length*24;
        using(var f=File.Create(file))using(var w=new BinaryWriter(f)){
            w.Write((uint)(second+len+4));w.Write((ushort)12);w.Write((ushort)1);w.Write(8u);w.Write(2u);
            w.Write("DATA"u8);w.Write(28);w.Write(b.Length);w.Write("SNAP"u8);w.Write(second-32);w.Write(len+4);
            while(f.Position<48)w.Write((byte)0);w.Write(b);while(f.Position<second)w.Write((byte)0);w.Write((uint)len|0x80000000u);
            foreach(var v in pos.Concat(normals??[])){w.Write(v.X);w.Write(v.Y);w.Write(v.Z);}
            for(int i=0;i<pos.Length;i++){w.Write((short)1);w.Write((short)0);w.Write((short)0);w.Write((short)0);w.Write(1f);w.Write(0f);w.Write(0f);w.Write(0f);}
        }
        using var check=new Resource();check.Read(file);
        var snap=check.Blocks.OfType<ParticleSnapshot>().Single();
        if(snap.NumParticles!=pos.Length||snap.AttributeData.Single(x=>x.Key.Name=="skinning").Value.Cast<ParticleSnapshot.SkinningData>().Any(x=>x.JointNames[0]!=joint))throw new InvalidDataException("Invalid native skinning snapshot serialization");
    }

    internal static void Run(string manifest){
        var q=JsonSerializer.Deserialize<Request>(File.ReadAllText(manifest),new JsonSerializerOptions{PropertyNameCaseInsensitive=true})!;
        bool horn=q.Mode=="horn";if(!horn&&q.Mode!="ball")throw new InvalidDataException("Unknown wearable anchor");
        var joint=horn?"helmet":"frostivus_leg_chain_5";
        using var mr=new Resource();mr.Read(q.Model);var model=(Model)mr.DataBlock!;
        _ = model.Skeleton.Bones.Single(b=>b.Name==joint);
        Vector3[]? ball=null;
        if(!horn)ball=ItemEffectScope.Geometry(model,model,sampleEdges:true)
            .Where(p=>p.Bones[Array.IndexOf(p.Weights,p.Weights.Max())]==joint).Select(p=>p.Position).Distinct().ToArray();
        foreach(var f in q.Particles){
            using var r=new Resource();r.Read(f.Input);var d=((ParticleSystem)r.DataBlock!).Data;var changed=new HashSet<object>();
            if(!d.TryGetValue("m_controlPointConfigurations",out var cfgs)) {cfgs=KVObject.Array();d["m_controlPointConfigurations"]=cfgs;}
            if(!cfgs.Values.Any(c=>c.TryGetValue("m_name",out var name)&&name.ToString(null)=="preview"))cfgs.Add(R(("m_name",new KVObject("preview"))));
            foreach(var cfg in cfgs.Values){
                var keep=cfg.TryGetValue("m_drivers",out var old)?old.Values.Where(v=>v.TryGetValue("m_iControlPoint",out var n)&&n.ToInt32(null)!=0):[];
                var drivers=A(keep); drivers.Add(R(("m_iControlPoint",new KVObject(0)),("m_iAttachType",new KVObject("PATTACH_ABSORIGIN_FOLLOW")),("m_entityName",new KVObject("parent"))));drivers.Add(R(("m_iControlPoint",new KVObject(horn?6:60)),("m_iAttachType",new KVObject("PATTACH_WORLDORIGIN")),("m_entityName",new KVObject("parent"))));cfg["m_drivers"]=A(drivers.Values.GroupBy(v=>v.TryGetValue("m_iControlPoint",out var cp)?cp.ToInt32(null):0).Select(g=>g.Last()));
                if(cfg.TryGetValue("m_previewState",out var state))state["m_previewModel"]=new KVObject("models/heroes/primal_beast/primal_beast_base.vmdl");
            }
            var inits=d.TryGetValue("m_Initializers",out var init)?init.Values.ToArray():[];
            var needle=horn?"C_INIT_InitSkinnedPositionFromCPSnapshot":"C_INIT_CreateOnModel";
            if(inits.Any(x=>Class(x)==needle)){
                if(f.SnapshotName==null||f.SnapshotFile==null)throw new InvalidDataException("Missing rigid point output");
                Vector3[] pts;Vector3[]? normals=null;
                if(horn){
                    using var s=new Resource();s.Read(f.OriginalSnap!);var sn=s.Blocks.OfType<ParticleSnapshot>().Single();
                    var skin=sn.AttributeData.Single(p=>p.Key.Name=="skinning").Value.Cast<ParticleSnapshot.SkinningData>().ToArray();
                    if(skin.Any(v=>!v.JointNames.Zip(v.Weights).Where(t=>t.Second>0).All(t=>t.First==joint)))throw new InvalidDataException("Horn snapshot is no longer rigidly bound to helmet");
                    pts=sn.AttributeData.Single(p=>p.Key.Name=="position").Value.Cast<Vector3>().ToArray();
                    normals=sn.AttributeData.FirstOrDefault(p=>p.Key.Name=="normal").Value?.Cast<Vector3>().ToArray();
                }else pts=ball!;
                WriteCloud(f.SnapshotFile,pts,normals,horn?"head":"leg_chain_5");
                // Leave CP6 on the horn: its emitters read the snapshot point count there.
                int scp=horn?6:60;
                d["m_hSnapshot"]=new KVObject(f.SnapshotName){Flag=KVFlag.Resource};d["m_nSnapshotControlPoint"]=new KVObject(scp);
                if(!horn) {
                    d["m_Initializers"]=A(inits.Select(x=>Class(x)!=needle?x:R(("_class",new KVObject("C_INIT_InitSkinnedPositionFromCPSnapshot")),("m_nSnapshotControlPointNumber",new KVObject(scp)),("m_nControlPointNumber",new KVObject(0)),("m_bRigid",new KVObject(true)),("m_bRandom",new KVObject(true)))));
                    var ops=d["m_Operators"].Values.ToArray();
                    if(!ops.Any(x=>Class(x)=="C_OP_LockToBone"))throw new InvalidDataException("Missing expected rigid wearable operator");
                    d["m_Operators"]=A(ops.Select(x=>Class(x)!="C_OP_LockToBone"?x:R(("_class",new KVObject("C_OP_SnapshotRigidSkinToBones")))));
                }
                foreach(var cfg in cfgs.Values){
                    var drivers=cfg["m_drivers"].Values.Where(x=>!x.TryGetValue("m_iControlPoint",out var cp)||cp.ToInt32(null)!=scp);
                    cfg["m_drivers"]=A(drivers.Append(R(("m_iControlPoint",new KVObject(scp)),("m_iAttachType",new KVObject("PATTACH_WORLDORIGIN")),("m_entityName",new KVObject("parent")))));
                }
                var refs=r.ExternalReferences!;if(!refs.ResourceRefInfoList.Any(t=>t.Name==f.SnapshotName))refs.ResourceRefInfoList.Add(new(){Name=f.SnapshotName,Id=Program.ComputeResourceId(f.SnapshotName)});changed.Add(refs);
            }
            var bytes=File.ReadAllBytes(f.Input);using(var output=File.Create(f.Output))Program.SerializePatchedResource(r,bytes,output,true,changed,preserveMetadata:true);
            using var check=new Resource();check.Read(f.Output);
        }
    }
}
