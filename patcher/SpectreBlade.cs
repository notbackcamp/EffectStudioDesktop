using ValveKeyValue;
using ValveResourceFormat;
using ValveResourceFormat.ResourceTypes;
internal static class SpectreBlade
{
    // Control points 6 and 8 sample skinned snapshots on the weapon.
    public static void Run(string input, string output)
    {
        using var r = new Resource { FileName = input };
        r.Read(input);
        var data = ((ParticleSystem)r.DataBlock!).Data;
        // These two systems now start independently on the wearable.
        var children=data["m_Children"].Values.Where(row=>{
            var n=row["m_ChildRef"].ToString(null);
            return !n.EndsWith("_ambient_weapon_flames.vpcf") && !n.EndsWith("_weapon_ambient_particulate.vpcf");
        }).ToArray();
        if(children.Length+2!=data["m_Children"].Count)throw new InvalidDataException("Blade emitters missing");
        data["m_Children"]=KVObject.Array(children);
        var found = new HashSet<int>();
        foreach (var cfg in data["m_controlPointConfigurations"].Values)
        foreach (var driver in cfg["m_drivers"].Values)
        {
            int cp = driver.TryGetValue("m_iControlPoint", out var v) ? v.ToInt32(null) : 0;
            if (cp is not (0 or 6 or 8)) continue;
            driver["m_iAttachType"] = new KVObject("PATTACH_ABSORIGIN_FOLLOW");
            driver["m_entityName"] = new KVObject("self");
            found.Add(cp);
        }
        if (!found.Contains(0) || !found.Contains(6)) throw new InvalidDataException("Invalid Spectre blade drivers");
        using var stream = File.Create(output);
        Program.SerializePatchedResource(r, File.ReadAllBytes(input), stream, true, preserveMetadata:true);
    }
}
