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
var restInv=Inv(Rest(ms));var donorInv=Inv(Rest(ds));var pf=new Frame(m.Skeleton,m.FlexControllers);var hf=new Frame(h.Skeleton,h.FlexControllers);int frames=0,poses=0;long checks=0;float swing=0,best=0,badDrift=0,geometryError=0,socketError=0,move=0;
foreach(var f in fixedMeshes){var native=originalMeshes.Single(e=>e.LoDMask==f.LoDMask);var prev=oldMeshes.Single(e=>e.LoDMask==f.LoDMask);var b=f.Mesh.VBIB.VertexBuffers.Single();var ob=native.Mesh.VBIB.VertexBuffers.Single();var pb=prev.Mesh.VBIB.VertexBuffers.Single();
 Check(b.ElementCount==ob.ElementCount&&b.ElementSizeInBytes==ob.ElementSizeInBytes,"mesh vertex count");
 var vi=b.InputLayoutFields.Single(i=>i.SemanticName=="BLENDINDICES");var wi=b.InputLayoutFields.Single(i=>i.SemanticName=="BLENDWEIGHT");
 var ji=VBIB.GetBlendIndicesArray(b,vi,m.GetRemapTable(f.MeshIndex));var oldj=VBIB.GetBlendIndicesArray(pb,vi,bad.GetRemapTable(prev.MeshIndex));
 var pos=VBIB.GetVector3AttributeArray(b,b.InputLayoutFields.Single(i=>i.SemanticName=="POSITION"));
 var skirt=Bone(m,"Skirt_R2C0"); Check(ji.Select((id,i)=>id==(i%4==1?skirt.Index:ms.Index)).All(x=>x),"all vertices must reference real animated anchor");
 Check(oldj.Where((i,x)=>pb.Data[x/4*(int)pb.ElementSizeInBytes+(int)wi.Offset+x%4]>0).All(i=>bad.Skeleton.Bones[i].IsProceduralCloth),"old 1.8.3 skin must depend on procedural controllers");
 for(int j=0;j<b.ElementCount;j++){var offset=j*(int)b.ElementSizeInBytes; Check(b.Data[offset+(int)wi.Offset]+b.Data[offset+(int)wi.Offset+1]==255&&(b.Data[offset+(int)wi.Offset+1] is 24 or 85)&&b.Data[offset+(int)wi.Offset+2]==0&&b.Data[offset+(int)wi.Offset+3]==0,"normalized back and cloth weights");for(int k=0;k<b.ElementSizeInBytes;k++)if((k<vi.Offset||k>=vi.Offset+4)&&(k<wi.Offset||k>=wi.Offset+4))Check(b.Data[offset+k]==ob.Data[offset+k],"geometry UV normals unchanged");}
 Check(b.ElementCount>0&&f.Mesh.VBIB.IndexBuffers.Single().Data.SequenceEqual(native.Mesh.VBIB.IndexBuffers.Single().Data),"original triangle indices");
 foreach(var clip in clips){var fc=fixedClips[clip.Name].Single();Check(fc.FrameCount==clip.FrameCount,"original animation frame count");
  for(int frame=0;frame<clip.FrameCount;frame++){frames++;hf.Clear(h.Skeleton);pf.Clear(m.Skeleton);hf.FrameIndex=pf.FrameIndex=frame;clip.DecodeFrame(hf);fc.DecodeFrame(pf);
   if(clip.IsAdditive){clip.ComposeAdditiveOverBindPose(hf.Bones,h.Skeleton);fc.ComposeAdditiveOverBindPose(pf.Bones,m.Skeleton);}
   var expectedSpine=Pose(hs,hf); var actualSpine=Pose(ms,pf);
   foreach(var (yaw,travel) in new[]{(0f,Vector3.Zero),(0.5f,new Vector3(128,0,0)),(1.7f,new Vector3(768,265,50)),(-1.3f,new Vector3(-128,256,12))}){
    poses++;var en=Matrix4x4.CreateRotationZ(yaw)*Matrix4x4.CreateTranslation(travel);var desired=donorInv*expectedSpine*en;var actual=restInv*actualSpine*en;
    var inverseEntitySpine=Inv(expectedSpine*en);
    foreach(var p in pos){var want=Vector3.Transform(p,desired); var got=Vector3.Transform(p,actual);best=Math.Max(best,Vector3.Distance(want,got));geometryError=Math.Max(geometryError,Vector3.Distance(Vector3.Transform(got,inverseEntitySpine),Vector3.Transform(p,restInv)));badDrift=Math.Max(badDrift,Vector3.Distance(p,want));move=Math.Max(move,Vector3.Distance(got,p));checks++;}
    foreach(var name in new[]{"back","backb"}){var oldA=native.Mesh.Attachments[name][0];var newA=f.Mesh.Attachments[name][0];Check(newA.Name=="Spine_1","socket anchor");
    var second=f.Mesh.Attachments[name][1];
    Check(second.Name==skirt.Name,"secondary anchor");
    var bind=Vector3.Transform(newA.Offset,Rest(ms));
    var testPose=Matrix4x4.CreateRotationX(.1f)*Rest(skirt)*restInv*actualSpine;
    var glow=Vector3.Lerp(Vector3.Transform(bind,actual),Vector3.Transform(bind,Inv(Rest(skirt))*testPose*en),24f/255);
    var clock=Vector3.Lerp(Vector3.Transform(newA.Offset,actualSpine*en),Vector3.Transform(second.Offset,testPose*en),24f/255);
    Check(Vector3.Distance(glow,clock)<.005f,"weighted light offset");
    swing=Math.Max(swing,Vector3.Distance(clock,Vector3.Transform(bind,actual)));
    var oldLocal=Matrix4x4.CreateFromQuaternion(oldA.Rotation)*Matrix4x4.CreateTranslation(oldA.Offset)*Rest(Bone(d,oldA.Name))*donorInv;var newLocal=Matrix4x4.CreateFromQuaternion(newA.Rotation)*Matrix4x4.CreateTranslation(newA.Offset);var want=oldLocal*expectedSpine*en;var got=newLocal*actualSpine*en;foreach(var p in new[]{Vector3.Zero,Vector3.UnitX*5,Vector3.UnitY*5}){socketError=Math.Max(socketError,Vector3.Distance(Vector3.Transform(p,want),Vector3.Transform(p,got)));checks++;}}
   }
  }
 }
}
Check(swing>.01f,"secondary response");Check(best<0.005f&&geometryError<0.005f&&socketError<0.005f,"movement difference");Check(move>700&&badDrift>700,"world translation test");
Console.WriteLine(JsonSerializer.Serialize(new{swing,frames,poses,checks,positionError=best,localError=geometryError,socketError,move,frozenControllerProxyError=badDrift,vertices=fixedMeshes.Sum(e=>e.Mesh.VBIB.VertexBuffers.Single().ElementCount),clips=clips.Select(a=>a.Name)}));
