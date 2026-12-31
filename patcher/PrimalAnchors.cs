using System.Numerics;
using System.Text.Json;
using ValveKeyValue;
using ValveResourceFormat;
using ValveResourceFormat.Blocks;
using ValveResourceFormat.ResourceTypes;
using ValveKeyValue.KeyValues3;

// These two effects are rigidly attached to ONE wearable bone, absent from the base hero.
// Never ask a particle system spawned by a substitute economy slot to skin against its parent.
internal static class PrimalAnchors {
    internal record Part(string Input,string Output,string? SnapshotName,string? SnapshotFile,string? OriginalSnap);
    internal record Request(string Model,string Mode,Part[] Particles);
    static KVObject A(IEnumerable<KVObject> a)=>KVObject.Array(a);
    static KVObject R(params (string,KVObject)[] v){var r=KVObject.Collection();foreach(var (k,x) in v)r[k]=x;return r;}
    static string Class(KVObject k)=>k.TryGetValue("_class",out var c)?c.ToString(null):"";

    // Position-only snapshots avoid accidentally reapplying the wearable skeleton a second time.
    // Preserve authored normals if supplied. DATA declares offsets into the uncompressed SNAP payload.
    static void WriteCloud(string file,Vector3[] pos,Vector3[]? normals) {
        if(pos.Length==0||pos.Length>100000||pos.Any(p=>!float.IsFinite(p.LengthSquared()))||normals!=null&&normals.Length!=pos.Length)
            throw new InvalidDataException("Invalid rigid cosmetic point cloud");
        KVObject Attr(string name,int offset)=>R(("name",new KVObject(name)),("type",new KVObject("float3")),("data_offset",new KVObject(offset)),("data_size",new KVObject(pos.Length*12)));
        var attrs=A(new[]{Attr("position",0)});if(normals!=null)attrs.Add(Attr("normal",pos.Length*12));
        var data=R(("num_particles",new KVObject(pos.Length)),("attributes",attrs),("string_list",KVObject.Array()));
        var kv=new BinaryKV3(data,new KV3ID("generic",new Guid("7412167c-06e9-4698-aff2-e63eb59037e7")),BlockType.DATA){Resource=null!};
        var b=HeroActivityRules.SerializeActivity(kv,4);int second=(48+b.Length+7)&~7,len=pos.Length*12*(normals==null?1:2);
        using(var f=File.Create(file))using(var w=new BinaryWriter(f)){
            w.Write((uint)(second+len+4));w.Write((ushort)12);w.Write((ushort)1);w.Write(8u);w.Write(2u);
            w.Write("DATA"u8);w.Write(28);w.Write(b.Length);w.Write("SNAP"u8);w.Write(second-32);w.Write(len+4);
            while(f.Position<48)w.Write((byte)0);w.Write(b);while(f.Position<second)w.Write((byte)0);w.Write((uint)len|0x80000000u);
            foreach(var v in pos.Concat(normals??[])){w.Write(v.X);w.Write(v.Y);w.Write(v.Z);}
        }
        using var check=new Resource();check.Read(file);
        if(check.Blocks.OfType<ParticleSnapshot>().Single().NumParticles!=pos.Length)throw new InvalidDataException("Invalid rigid snapshot serialization");
    }

    internal static void Run(string manifest){
        var q=JsonSerializer.Deserialize<Request>(File.ReadAllText(manifest),new JsonSerializerOptions{PropertyNameCaseInsensitive=true})!;
        bool horn=q.Mode=="horn";if(!horn&&q.Mode!="ball")throw new InvalidDataException("Unknown wearable anchor");
        var joint=horn?"helmet":"frostivus_leg_chain_5";var socket=horn?"harlord_attrition_horn":"harlord_snowbeast_ball";
        using var mr=new Resource();mr.Read(q.Model);var model=(Model)mr.DataBlock!;
        var bone=model.Skeleton.Bones.Single(b=>b.Name==joint);
        var world=Matrix4x4.Identity;for(var b=bone;b!=null;b=b.Parent)world*=b.BindPose;
        var pivot=world.Translation;
        Vector3[]? ball=null;
        if(!horn)ball=ItemEffectScope.Geometry(model,model,sampleEdges:true)
            .Where(p=>p.Bones[Array.IndexOf(p.Weights,p.Weights.Max())]==joint).Select(p=>p.Position-pivot).Distinct().ToArray();
        foreach(var f in q.Particles){
            using var r=new Resource();r.Read(f.Input);var d=((ParticleSystem)r.DataBlock!).Data;var changed=new HashSet<object>();
            if(!d.TryGetValue("m_controlPointConfigurations",out var cfgs)) {cfgs=KVObject.Array();d["m_controlPointConfigurations"]=cfgs;}
            if(!cfgs.Values.Any(c=>c.TryGetValue("m_name",out var name)&&name.ToString(null)=="preview"))cfgs.Add(R(("m_name",new KVObject("preview"))));
            foreach(var cfg in cfgs.Values){
                var keep=cfg.TryGetValue("m_drivers",out var old)?old.Values.Where(v=>v.TryGetValue("m_iControlPoint",out var n)&&n.ToInt32(null)!=0):[];
                var drivers=A(keep); drivers.Add(R(("m_iControlPoint",new KVObject(0)),("m_iAttachType",new KVObject("PATTACH_POINT_FOLLOW")),("m_attachmentName",new KVObject(socket)),("m_entityName",new KVObject("self"))));cfg["m_drivers"]=drivers;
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
                    pts=sn.AttributeData.Single(p=>p.Key.Name=="position").Value.Cast<Vector3>().Select(v=>v-pivot).ToArray();
                    normals=sn.AttributeData.FirstOrDefault(p=>p.Key.Name=="normal").Value?.Cast<Vector3>().ToArray();
                }else pts=ball!;
                WriteCloud(f.SnapshotFile,pts,normals);
                // Leave CP6 on the horn: its emitters read the snapshot point count there.
                int scp=horn?6:60;
                d["m_hSnapshot"]=new KVObject(f.SnapshotName){Flag=KVFlag.Resource};d["m_nSnapshotControlPoint"]=new KVObject(scp);
                d["m_Initializers"]=A(inits.Select(x=>Class(x)!=needle?x:R(("_class",new KVObject("C_INIT_InitFromCPSnapshot")),("m_nAttributeToRead",new KVObject(0)),("m_nAttributeToWrite",new KVObject(0)),("m_nControlPointNumber",new KVObject(scp)),("m_nLocalSpaceCP",new KVObject(0)),("m_bRandom",new KVObject(!horn||x.TryGetValue("m_bRandom",out var rand)&&rand.ToBoolean(null))))));
                var ops=d["m_Operators"].Values.ToArray();var opName=horn?"C_OP_SnapshotRigidSkinToBones":"C_OP_LockToBone";
                if(!ops.Any(x=>Class(x)==opName))throw new InvalidDataException("Missing expected rigid wearable operator");
                d["m_Operators"]=A(ops.Select(x=>Class(x)!=opName?x:R(("_class",new KVObject("C_OP_PositionLock")),("m_nControlPointNumber",new KVObject(0)),("m_bLockRot",new KVObject(true)),("m_flStartTime_min",new KVObject(1f)),("m_flStartTime_max",new KVObject(1f)),("m_flEndTime_min",new KVObject(1f)),("m_flEndTime_max",new KVObject(1f)))));
                var refs=r.ExternalReferences!;if(!refs.ResourceRefInfoList.Any(t=>t.Name==f.SnapshotName))refs.ResourceRefInfoList.Add(new(){Name=f.SnapshotName,Id=Program.ComputeResourceId(f.SnapshotName)});changed.Add(refs);
            }
            var bytes=File.ReadAllBytes(f.Input);using(var output=File.Create(f.Output))Program.SerializePatchedResource(r,bytes,output,true,changed,preserveMetadata:true);
            using var check=new Resource();check.Read(f.Output);
        }
    }
}
