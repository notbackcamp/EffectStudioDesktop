using System.Numerics;
using System.Text.Json;
using ValveResourceFormat;
using ValveResourceFormat.Blocks;
using ValveResourceFormat.ResourceTypes;
using ValveResourceFormat.ResourceTypes.ModelAnimation;
void Check(bool ok,string msg){if(!ok)throw new Exception(msg);}
using var donor=new Resource{FileName=args[0]};donor.Read(args[0]);
using var original=new Resource{FileName=args[1]};original.Read(args[1]);
using var old=new Resource{FileName=args[2]};old.Read(args[2]);
using var patch=new Resource{FileName=args[3]};patch.Read(args[3]);
var d=(Model)donor.DataBlock!;var h=(Model)original.DataBlock!;var bad=(Model)old.DataBlock!;var m=(Model)patch.DataBlock!;
Matrix4x4 Rest(Bone b)=>b.BindPose*(b.Parent is null?Matrix4x4.Identity:Rest(b.Parent));
Matrix4x4 Pose(Bone b,Frame f){var k=f.Bones[b.Index];return Matrix4x4.CreateScale(k.Scale)*Matrix4x4.CreateFromQuaternion(k.Angle)*Matrix4x4.CreateTranslation(k.Position)*(b.Parent is null?Matrix4x4.Identity:Pose(b.Parent,f));}
Bone Bone(Model p,string n)=>p.Skeleton.Bones.Single(b=>b.Name==n);
Matrix4x4 Inv(Matrix4x4 x){Check(Matrix4x4.Invert(x,out var v),"matrix invert");return v;}
var hs=Bone(h,"Spine_1");var ms=Bone(m,"Spine_1");var ds=Bone(d,"Spine_1");
var originalMeshes=d.GetEmbeddedMeshesAndLoD().ToArray();var fixedMeshes=m.GetEmbeddedMeshesAndLoD().Where(e=>e.Name.Contains("warsituation_back")).ToArray();var oldMeshes=bad.GetEmbeddedMeshesAndLoD().Where(e=>e.Name.Contains("warsituation_back")).ToArray();
Check(originalMeshes.Length==2&&fixedMeshes.Length==2&&oldMeshes.Length==2,"Both LODs");
var clips=h.GetEmbeddedAnimations().Where(a=>new[]{"run_anim","surge_run_anim","idle_anim","attack_anim","vacuum_anim","stun_anim","die"}.Contains(a.Name)).ToArray();
Check(clips.Length==7,"missing stock sequences");
var fixedClips=m.GetEmbeddedAnimations().ToLookup(a=>a.Name);
var pf = new Frame(m.Skeleton,m.FlexControllers);
var hf = new Frame(h.Skeleton,h.FlexControllers);
var anchor = Bone(m,"back0");
Check(anchor.Parent == ms && Bone(m,"back1").Parent == anchor, "Keeper hierarchy");
var solver = patch.GetBlockByType(BlockType.PHYS);
var originalSolver = donor.GetBlockByType(BlockType.PHYS);
Check(solver.ToString() == originalSolver.ToString() && solver.ToString().Contains("back0"), "Keeper solver");
var external = File.ReadAllBytes(args[4]);
var wrist = original.GetBlockByType(BlockType.PHYS);
Check(external.AsSpan(28).SequenceEqual(File.ReadAllBytes(args[1]).AsSpan((int)wrist.Offset,(int)wrist.Size)), "wrist solver");
foreach(var f in fixedMeshes) {
    var native = originalMeshes.Single(e=>e.LoDMask==f.LoDMask);
    var b = f.Mesh.VBIB.VertexBuffers.Single();
    var ob = native.Mesh.VBIB.VertexBuffers.Single();
    var vi = b.InputLayoutFields.Single(i=>i.SemanticName=="BLENDINDICES");
    var ids = VBIB.GetBlendIndicesArray(b,vi,m.GetRemapTable(f.MeshIndex));
    var oid = VBIB.GetBlendIndicesArray(ob,vi,d.GetRemapTable(native.MeshIndex));
    Check(ids.Select(i=>m.Skeleton.Bones[i].Name).SequenceEqual(oid.Select(i=>d.Skeleton.Bones[i].Name)), "original skin");
    Check(b.Data.SequenceEqual(ob.Data),"original vertices and weights");
    foreach(var name in new[]{"back","backb"})
        Check(f.Mesh.Attachments[name][0].Name=="back1","socket must move with clock");
}
int frames=0;
float error=0;
var offset = Rest(Bone(d,"back0"))*Inv(Rest(ds));
foreach(var clip in clips) {
    var fc=fixedClips[clip.Name].Single();
    Check(fc.FrameCount==clip.FrameCount,"original animation frame count");
    for(int frame=0;frame<clip.FrameCount;frame++) {
        frames++;
        hf.Clear(h.Skeleton); pf.Clear(m.Skeleton);
        hf.FrameIndex=pf.FrameIndex=frame;
        clip.DecodeFrame(hf); fc.DecodeFrame(pf);
        if(clip.IsAdditive) {
            clip.ComposeAdditiveOverBindPose(hf.Bones,h.Skeleton);
            fc.ComposeAdditiveOverBindPose(pf.Bones,m.Skeleton);
        }
        var expected = (offset*Pose(hs,hf)).Translation;
        var got = Pose(anchor,pf).Translation;
        error=Math.Max(error,Vector3.Distance(expected,got));
    }
}
Console.WriteLine(JsonSerializer.Serialize(new{frames,error}));
Check(error<.005f,"back0 drift");
