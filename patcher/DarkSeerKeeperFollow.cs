using System.Globalization;
using System.Numerics;
using System.Text.Json;
using ValveKeyValue;
using ValveResourceFormat;
using ValveResourceFormat.Blocks;
using ValveResourceFormat.ResourceTypes;
using ValveResourceFormat.ResourceTypes.ModelAnimation;

// The standalone Keeper's cloth controller is not initialized reliably when the
// default item's economy flags are used. In particular its static FE anchor
// back0 is also flagged procedural and has no channel in Dark Seer's locomotion.
// Skin this exact cosmetic to the real, animated parent authored in its model,
// Spine_1. Mix in a small amount of the hero's live skirt motion on the clock,
// and more on the loose ribbons. The glow snapshots use the clock weights.
internal static class DarkSeerKeeperFollow
{
    const string Host = "models/heroes/dark_seer/dark_seer.vmdl";
    const string MeshPrefix = "ds_manipulator_of_warsituation_back";
    const string Spine = "Spine_1";
    const string Skirt = "Skirt_R2C0";
    static readonly HashSet<string> Cloth = new(StringComparer.Ordinal)
    { "back0", "back1", "clothA0", "clothA1", "clothA2", "clothA3", "clothB0", "clothB1", "clothB2", "clothB3" };
    const byte Swing=24;
    private sealed record Request(string Input, string Output, string Report);
    internal static void BindLight(string input,string output){
        using var r=new Resource{FileName=input};r.Read(input);
        if(r.DataBlock is ParticleSystem particle){
            var data=particle.Data;
            if(data.TryGetValue("m_Initializers",out var inits))
                foreach(var op in inits.Values)
                    if(Text(op["_class"])=="C_INIT_InitSkinnedPositionFromCPSnapshot")op["m_bRigid"]=new KVObject(false);
            if(data.TryGetValue("m_Operators",out var ops))
                foreach(var op in ops.Values)
                    if(Text(op["_class"])=="C_OP_SnapshotRigidSkinToBones"){
                        op["_class"]=new KVObject("C_OP_SnapshotSkinToBones");
                        op["m_flLifeTimeFadeStart"]=new KVObject(1f);
                        op["m_flLifeTimeFadeEnd"]=new KVObject(1f);
                    }
            if(data.TryGetValue("m_controlPointConfigurations",out var configs))
                foreach(var cfg in configs.Values)
                    if(cfg.TryGetValue("m_drivers",out var drivers)){
                        bool main=false,hasSix=false;
                        foreach(var d in drivers.Values){
                            int cp=d.TryGetValue("m_iControlPoint",out var v)?Int(v):0;
                            if(cp==6)hasSix=true;
                            if(cp==0||cp==6){
                                d["m_iAttachType"]=new KVObject("PATTACH_ABSORIGIN_FOLLOW");
                                d["m_entityName"]=new KVObject("self");
                            }
                            if(cp==11||cp==12){
                                main=true;
                                d["m_iAttachType"]=new KVObject("PATTACH_POINT_FOLLOW");
                                d["m_attachmentName"]=new KVObject(cp==11?"back":"backb");
                                d["m_entityName"]=new KVObject("self");
                            }
                        }
                        if(main&&!hasSix){
                            var d=KVObject.Collection();
                            d["m_iControlPoint"]=new KVObject(6);
                            d["m_iAttachType"]=new KVObject("PATTACH_ABSORIGIN_FOLLOW");
                            d["m_entityName"]=new KVObject("self");
                            cfg["m_drivers"]=Arr(drivers.Values.Append(d));
                        }
                    }
            using var stream=File.Create(output);
            Program.SerializePatchedResource(r,File.ReadAllBytes(input),stream,true,preserveMetadata:true);
            return;
        }
        var snap=r.Blocks.OfType<ParticleSnapshot>().Single();
        var pos=snap.AttributeData.Single(a=>a.Key.Name=="position").Value.Cast<Vector3>().ToArray();
        if(pos.Length==0 || snap.AttributeData.Count!=2)throw new InvalidDataException("Unexpected Keeper light snapshot");
        ItemEffectScope.Snapshot(output,pos.Select(p=>new ItemEffectScope.Point(p,[Spine,Skirt,"",""],[(255-Swing)/255f,Swing/255f,0f,0f])).ToList());
    }
    static string Text(KVObject o) => o.ToString(CultureInfo.InvariantCulture);
    static int Int(KVObject o) => o.ToInt32(CultureInfo.InvariantCulture);
    static KVObject Arr(IEnumerable<KVObject> a) { var v = KVObject.Array(); foreach (var o in a) v.Add(o); return v; }
    static KVObject V(params float[] a) => Arr(a.Select(v=>new KVObject(v)));
    static float[] Floats(KVObject a) => a.Values.Select(v=>v.ToSingle(CultureInfo.InvariantCulture)).ToArray();
    static Matrix4x4 World(Bone b) => b.BindPose * (b.Parent is null ? Matrix4x4.Identity : World(b.Parent));
    static bool IsKeeper(string n) => n is MeshPrefix or MeshPrefix+"_lod1" or MeshPrefix+"__harlord" or MeshPrefix+"_lod1__harlord";
    static BinaryKV3 Read(Resource r, byte[] bytes, Block block) {
        var kv = new BinaryKV3(block.Type){Resource=r, Offset=block.Offset, Size=block.Size};
        using var br = new BinaryReader(new MemoryStream(bytes)); br.BaseStream.Position=block.Offset; kv.Read(br); return kv;
    }
    static byte[] Serialize(BinaryKV3 kv, byte[] bytes, Block b) => HeroActivityRules.SerializeActivity(kv, bytes[(int)b.Offset]);
    static KVObject ReplaceFirst(KVObject a, KVObject v) { var rows=a.Values.ToArray(); rows[0]=v; return Arr(rows); }
    static int ReanchorSockets(KVObject mesh, Matrix4x4 relative, Matrix4x4 skirtRelative) {
        var count=0;
        foreach(var row in mesh["m_attachments"].Values) {
            if(Text(row["key"]) is not ("back" or "backb")) continue;
            var a=row["value"]; if(Int(a["m_nInfluences"])!=1 || Text(a["m_influenceNames"].Values.First())!="back1")
                throw new InvalidDataException("Unexpected Keeper socket");
            var p=Floats(a["m_vInfluenceOffsets"].Values.First()); var q=Floats(a["m_vInfluenceRotations"].Values.First());
            if(p.Length!=3||q.Length!=4) throw new InvalidDataException("Invalid Keeper socket pose");
            var t=Matrix4x4.CreateFromQuaternion(new Quaternion(q[0],q[1],q[2],q[3]))*Matrix4x4.CreateTranslation(p[0],p[1],p[2])*relative;
            if(!Matrix4x4.Decompose(t,out var s,out var rot,out var pos) || Vector3.Distance(s,Vector3.One)>0.001f)
                throw new InvalidDataException("Nonrigid Keeper socket transform");
            a["m_influenceNames"]=ReplaceFirst(a["m_influenceNames"],new KVObject(Spine));
            a["m_vInfluenceOffsets"]=ReplaceFirst(a["m_vInfluenceOffsets"],V(pos.X,pos.Y,pos.Z));
            a["m_vInfluenceRotations"]=ReplaceFirst(a["m_vInfluenceRotations"],V(rot.X,rot.Y,rot.Z,rot.W));
            var other=Matrix4x4.CreateFromQuaternion(new Quaternion(q[0],q[1],q[2],q[3]))*Matrix4x4.CreateTranslation(p[0],p[1],p[2])*skirtRelative;
            if(!Matrix4x4.Decompose(other,out _,out var sr,out var sp))throw new InvalidDataException("Skirt bind pose");
            a["m_influenceNames"]=Arr([new KVObject(Spine),new KVObject(Skirt),new KVObject("")]);
            a["m_vInfluenceOffsets"]=Arr([V(pos.X,pos.Y,pos.Z),V(sp.X,sp.Y,sp.Z),V(0,0,0)]);
            a["m_vInfluenceRotations"]=Arr([V(rot.X,rot.Y,rot.Z,rot.W),V(sr.X,sr.Y,sr.Z,sr.W),V(0,0,0,1)]);
            a["m_influenceWeights"]=V((255-Swing)/255f,Swing/255f,0);
            a["m_nInfluences"]=new KVObject(2);count++;
        }
        return count;
    }
    public static void Run(string manifest) {
        var request=JsonSerializer.Deserialize<Request>(File.ReadAllText(manifest),new JsonSerializerOptions{PropertyNameCaseInsensitive=true})??throw new InvalidDataException("Empty Keeper request");
        var bytes=File.ReadAllBytes(request.Input);
        using var resource=new Resource{FileName=request.Input}; resource.Read(request.Input);
        var model=resource.DataBlock as Model??throw new InvalidDataException("Expected Dark Seer model");
        if(Text(model.Data["m_name"])!=Host && Text(model.Data["m_name"])!=Host+"_c") throw new InvalidDataException("Keeper profile is limited to Dark Seer");
        var bones=model.Skeleton.Bones;
        Bone Get(string n)=>bones.Single(b=>b.Name==n);
        var spine=Get(Spine);var skirt=Get(Skirt); var anchor=Get("back0");var socket=Get("back1");
        if(anchor.Parent!=spine || socket.Parent!=anchor || Cloth.Any(n=>!Get(n).IsProceduralCloth) || spine.IsProceduralCloth)
            throw new InvalidDataException("Unexpected Keeper cloth hierarchy");
        if(!Matrix4x4.Invert(World(spine),out var inverse)) throw new InvalidDataException("Invalid Spine_1 bind pose");
        var relative=World(socket)*inverse;
        if(!Matrix4x4.Invert(World(skirt),out var skirtInv))throw new InvalidDataException("Skirt inverse missing");
        var skirtRelative=World(socket)*skirtInv;
        var ctrlBlock=resource.GetBlockByType(BlockType.CTRL)??throw new InvalidDataException("Missing CTRL");
        var ctrl=Read(resource,bytes,ctrlBlock);
        var rows=ctrl.Data.Root["embedded_meshes"].Values.ToArray();
        var decoded=model.GetEmbeddedMeshesAndLoD().ToArray();
        var keepers=decoded.Where(e=>IsKeeper(e.Name)).ToArray();
        if(keepers.Length!=2 || !keepers.Select(e=>e.LoDMask).Order().SequenceEqual(new long[]{1,2}))
            throw new InvalidDataException("Expected both Keeper LODs: " + string.Join(", ", decoded.Select(e=>e.Name+":"+e.LoDMask)));
        var modelSkel=model.Data["m_modelSkeleton"];
        var flags=modelSkel["m_nFlag"].Values.ToArray();
        foreach(var name in Cloth) {var index=Get(name).Index; flags[index]=new KVObject((uint)(Int(flags[index]) & ~(int)ModelSkeletonBoneFlags.ProceduralCloth));}
        modelSkel["m_nFlag"]=Arr(flags);
        var remap=model.Data["m_remappingTable"].Values.ToArray();
        var starts=model.Data["m_remappingTableStarts"].Values.Select(Int).ToArray();
        var raw=new Dictionary<object,byte[]>();
        int sockets=0; float anchorRadius=0; var results=new List<object>();
        // Clone the exact host mesh's inverse bind rather than guessing a new
        // transform; the original donor POSITION/NORMAL/TEXCOORD never change.
        var spineRecord=decoded.First(e=>!IsKeeper(e.Name)).Mesh.Data["m_skeleton"]["m_bones"].Values.Single(b=>Text(b["m_boneName"])==Spine);
        foreach(var row in rows){
            if(!row.ContainsKey("m_Name")) continue;
            var name=Text(row["m_Name"]);
            var dataBlock=resource.GetBlockByIndex(Int(row["m_nDataBlock"]));
            var kv=Read(resource,bytes,dataBlock);var m=kv.Data.Root;
            // Host and each Keeper LOD carry exact original back sockets.
            int changes=0;
            if(IsKeeper(name)||name is "dark_seer_model" or "dark_seer_lod1_model" or "dark_seer_model__harlord" or "dark_seer_lod1_model__harlord")
                changes=ReanchorSockets(m,relative,skirtRelative);
            sockets+=changes;
            if(IsKeeper(name)) {
                var index=Int(row["m_nMeshIndex"]);var oldMap=model.GetRemapTable(index)??throw new InvalidDataException("Missing Keeper palette");
                var source=keepers.Single(e=>e.MeshIndex==index).Mesh;
                var buffer=source.VBIB.VertexBuffers.Single();var vb=row["m_vertexBuffers"].Values.Single();
                if(buffer.InputLayoutFields.Count(f=>f.SemanticName=="BLENDINDICES")!=1 || buffer.InputLayoutFields.Count(f=>f.SemanticName=="BLENDWEIGHT")!=1)
                    throw new InvalidDataException("Unexpected Keeper blend layout");
                var bi=buffer.InputLayoutFields.Single(f=>f.SemanticName=="BLENDINDICES");var bw=buffer.InputLayoutFields.Single(f=>f.SemanticName=="BLENDWEIGHT");
                if(bi.Format!=DXGI_FORMAT.R8G8B8A8_UINT||bw.Format!=DXGI_FORMAT.R8G8B8A8_UNORM || bi.Offset+4>buffer.ElementSizeInBytes || bw.Offset+4>buffer.ElementSizeInBytes)
                    throw new InvalidDataException("Unexpected Keeper blend format");
                var mapped=VBIB.GetBlendIndicesArray(buffer,bi,oldMap);
                var stride=checked((int)buffer.ElementSizeInBytes);var data=buffer.Data.ToArray();
                for(int v=0;v<buffer.ElementCount;v++) {
                    var at=v*stride; var w=data.AsSpan(at+(int)bw.Offset,4);
                    if(w[0]+w[1]+w[2]+w[3]<250 || w[0]+w[1]+w[2]+w[3]>260)
                        throw new InvalidDataException("Unnormalized Keeper weight");
                    for(int i=0;i<4;i++) if(w[i]!=0 && !Cloth.Contains(bones[mapped[4*v+i]].Name)) throw new InvalidDataException("Unexpected weighted Keeper bone");
                    var swing=bones[mapped[4*v]].Name.StartsWith("cloth")?(byte)85:Swing;
                    var idx=data.AsSpan(at+(int)bi.Offset,4);idx.Clear();idx[1]=1;
                    w.Clear();w[0]=(byte)(255-swing);w[1]=swing;
                }
                var vbBlock=resource.GetBlockByIndex(Int(vb["m_nBlockIndex"]));
                if(vbBlock.Type!=BlockType.MVTX||!raw.TryAdd(vbBlock,data)) throw new InvalidDataException("Unexpected Keeper vertex buffer");
                foreach(var key in new[]{"m_bMeshoptCompressed","m_bCompressedZSTD","m_bCompressedZ3"}) if(vb.ContainsKey(key)) vb[key]=new KVObject(false);
                var positions=VBIB.GetVector3AttributeArray(buffer,buffer.InputLayoutFields.Single(f=>f.SemanticName=="POSITION"));
                var min=new Vector3(float.MaxValue);var max=new Vector3(float.MinValue);float radius=0;
                foreach(var p in positions){var local=Vector3.Transform(p,inverse);min=Vector3.Min(min,local);max=Vector3.Max(max,local);radius=Math.Max(radius,local.Length());}
                anchorRadius=Math.Max(anchorRadius,radius);
                var c=(min+max)/2;var sz=max-min;
                var sk=m["m_skeleton"];
                var meshBones=sk["m_bones"].Values.ToArray();
                var b=meshBones.Single(x=>Text(x["m_boneName"])=="back0");var s=meshBones.Single(x=>Text(x["m_boneName"])==Skirt);
                b["m_boneName"]=new KVObject(Spine); b["m_parentName"]=new KVObject(""); b["m_invBindPose"]=spineRecord["m_invBindPose"];
                b["m_bbox"]["m_vecCenter"]=V(c.X,c.Y,c.Z);b["m_bbox"]["m_vecSize"]=V(sz.X,sz.Y,sz.Z);b["m_flSphereRadius"]=new KVObject(radius);
                sk["m_bones"]=Arr(new[]{b,s});
                if(sk["m_boneParents"].Count>0) throw new InvalidDataException("Unexpected Keeper mesh parents");
                var start=starts[index];var end=index+1<starts.Length?starts[index+1]:remap.Length;
                if(end-start!=meshBones.Length || end-start<2)throw new InvalidDataException("Invalid Keeper palette span");
                for(int i=start;i<end;i++)remap[i]=new KVObject(i==start+1?skirt.Index:spine.Index);
                changes++;results.Add(new {name,lod=keepers.Single(e=>e.MeshIndex==index).LoDMask,vertices=buffer.ElementCount});
            }
            if(changes>0) raw.Add(dataBlock,Serialize(kv,bytes,dataBlock));
        }
        if(sockets!=8 || results.Count!=2) throw new InvalidDataException($"Missing Keeper sockets or meshes ({sockets}, {results.Count})");
        var spheres=modelSkel["m_boneSphere"].Values.ToArray();
        spheres[spine.Index]=new KVObject(Math.Max(spheres[spine.Index].ToSingle(CultureInfo.InvariantCulture),anchorRadius));
        modelSkel["m_boneSphere"]=Arr(spheres);
        model.Data["m_remappingTable"]=Arr(remap);
        raw.Add(ctrlBlock,Serialize(ctrl,bytes,ctrlBlock));
        using(var stream=File.Create(request.Output))Program.SerializePatchedResource(resource,bytes,stream,true,new HashSet<object>(),true,raw);
        using var verify=new Resource{FileName=request.Output};verify.Read(request.Output);var output=(Model)verify.DataBlock!;
        if(output.GetEmbeddedMeshesAndLoD().Where(e=>IsKeeper(e.Name)).Count()!=2)throw new InvalidDataException("Keeper output lost meshes");
        foreach(var e in output.GetEmbeddedMeshesAndLoD().Where(e=>IsKeeper(e.Name))) {
            var b=e.Mesh.VBIB.VertexBuffers.Single();var ids=VBIB.GetBlendIndicesArray(b,b.InputLayoutFields.Single(f=>f.SemanticName=="BLENDINDICES"),output.GetRemapTable(e.MeshIndex));
            if(ids.Where((id,i)=>output.Skeleton.Bones[id].Name!=(i%4==1?Skirt:Spine)).Any()||e.Mesh.Attachments["back"][0].Name!=Spine||e.Mesh.Attachments["backb"][0].Name!=Spine)
                throw new InvalidDataException("Keeper skin or sockets failed native round trip");
        }
        if(output.Skeleton.Bones.Any(b=>Cloth.Contains(b.Name)&&b.IsProceduralCloth)) throw new InvalidDataException("Stale Keeper procedural flag");
        File.WriteAllText(request.Report,JsonSerializer.Serialize(new{version=1,anchor=Spine,sockets,meshes=results}));
    }
}
