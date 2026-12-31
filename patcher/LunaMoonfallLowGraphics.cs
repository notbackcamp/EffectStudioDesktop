using System.Runtime.InteropServices;
using System.Text.Json;
using SkiaSharp;
using ValveResourceFormat;
using ValveResourceFormat.ResourceTypes;

// The authored Golden Moonfall stores much of its color in the golden cube
// reflection. On the low-spec branch that disables specular, bake the
// constant (solid-angle-weighted) environment contribution into its diffuse.
// Do not touch the VMAT or unrelated textures, geometry or other mask channels.
internal static class LunaMoonfallLowGraphics
{
    private sealed record Request(string Material, string Color, string Mask, string Cube,
        string OutputColor, string OutputMask);
    private static double Linear(byte c)
    {
        var x = c / 255.0;
        return x <= 0.04045 ? x / 12.92 : Math.Pow((x + 0.055) / 1.055, 2.4);
    }
    private static byte Srgb(double x)
    {
        x = Math.Clamp(x, 0, 1);
        return (byte)Math.Round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.Pow(x, 1 / 2.4) - 0.055));
    }

    private static void Put(SKBitmap bitmap, SKColor[] colors)
    {
        if (bitmap.AlphaType != SKAlphaType.Unpremul ||
            bitmap.ColorType is not (SKColorType.Rgba8888 or SKColorType.Bgra8888) ||
            bitmap.RowBytes != 4 * bitmap.Width)
            throw new InvalidDataException("Unexpected Moonfall texture layout");
        // SKBitmap.Pixels setter premultiplies transparent colors, which would
        // destroy the independent RGB channels of the packed mask.
        var bytes = new byte[4 * colors.Length];
        var rgba = bitmap.ColorType == SKColorType.Rgba8888;
        for (int i = 0; i < colors.Length; i++)
        {
            var c = colors[i];
            bytes[4*i] = rgba ? c.Red : c.Blue;
            bytes[4*i+1] = c.Green;
            bytes[4*i+2] = rgba ? c.Blue : c.Red;
            bytes[4*i+3] = c.Alpha;
        }
        Marshal.Copy(bytes, 0, bitmap.GetPixels(), bytes.Length);
        if (!bitmap.Pixels.SequenceEqual(colors))
            throw new InvalidDataException("Moonfall channel preservation failed");
    }

    public static void Run(string manifest)
    {
        var q = JsonSerializer.Deserialize<Request>(File.ReadAllText(manifest),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? throw new InvalidDataException();
        static Resource Read(string file)
        {
            var r = new Resource { FileName = file };
            r.Read(file);
            return r;
        }
        using var mr = Read(q.Material);
        using var cr = Read(q.Color);
        using var br = Read(q.Mask);
        using var er = Read(q.Cube);
        if (mr.DataBlock is not Material m || cr.DataBlock is not Texture color || br.DataBlock is not Texture mask ||
            er.DataBlock is not Texture cube || m.Name != "materials/models/items/luna/moonfall/moonfall_gold.vmat" ||
            m.ShaderName != "hero.vfx" || m.IntParams.GetValueOrDefault("F_SPECULAR_CUBE_MAP") != 1 ||
            m.IntParams.GetValueOrDefault("F_MASK_CUBE_MAP_BY_METALNESS") != 1 ||
            !m.FloatParams.TryGetValue("g_flCubeMapScalar", out var scalar) || !float.IsFinite(scalar) || scalar <= 0 ||
            !m.TextureParams["g_tColor"].EndsWith("/moonfall_gold_color_psd_8eeb1601.vtex") ||
            !m.TextureParams["g_tMasks1"].EndsWith("/moonfall_gold_detailmask_tga_5d85258b.vtex") ||
            !m.TextureParams["g_tCubeMap"].EndsWith("/cube_idol_gold_cube_tga_9da219f2.vtex"))
            throw new InvalidDataException("Golden Moonfall authored reflection material changed");
        if (color.Width != mask.Width || color.Height != mask.Height || EditorTextures.Faces(color) != 1 ||
            EditorTextures.Faces(mask) != 1 || EditorTextures.Faces(cube) != 6 || color.Depth != 1 || mask.Depth != 1)
            throw new InvalidDataException("Golden Moonfall authored texture dimensions changed");
        using var a = color.GenerateBitmap();
        using var b = mask.GenerateBitmap();
        var sums = new double[3];
        double weight = 0;
        for (int face = 0; face < 6; face++)
        {
            using var image = cube.GenerateBitmap(0, (Texture.CubemapFace)face);
            var p = image.Pixels;
            for (int y = 0; y < image.Height; y++)
            for (int x = 0; x < image.Width; x++)
            {
                double u = (x+.5)/image.Width*2-1, v = (y+.5)/image.Height*2-1;
                double w = 1/Math.Pow(1+u*u+v*v,1.5);
                var s = p[y*image.Width+x];
                sums[0] += Linear(s.Red)*w;
                sums[1] += Linear(s.Green)*w;
                sums[2] += Linear(s.Blue)*w;
                weight += w;
            }
        }
        var ambient = sums.Select(x => scalar * x / weight).ToArray();
        var pixels = a.Pixels;
        var masks = b.Pixels;
        int changed = 0;
        for(int i = 0; i < pixels.Length; i++)
        {
            double metal = masks[i].Blue/255.0;
            if (metal == 0) continue;
            var s = pixels[i];
            var k = masks[i];
            byte Bake(byte orig,int ch) => Srgb(Linear(orig)*(1-metal) + ambient[ch]*metal);
            pixels[i] = new SKColor(Bake(s.Red,0), Bake(s.Green,1), Bake(s.Blue,2), s.Alpha);
            masks[i] = new SKColor(k.Red, k.Green, 0, k.Alpha);
            changed++;
        }
        if (changed == 0) throw new InvalidDataException("No metalness texels on Golden Moonfall");
        Put(a, pixels);
        Put(b, masks);
        EditorTextures.Write(color, a, q.OutputColor);
        EditorTextures.Write(mask, b, q.OutputMask);
        using var outColor = Read(q.OutputColor);
        using var outMask = Read(q.OutputMask);
        using var cCheck = ((Texture)outColor.DataBlock!).GenerateBitmap();
        using var mCheck = ((Texture)outMask.DataBlock!).GenerateBitmap();
        if (!cCheck.Pixels.SequenceEqual(pixels) || !mCheck.Pixels.SequenceEqual(masks))
            throw new InvalidDataException("Golden Moonfall output texture failed round trip");
        Console.WriteLine($"[INFO] Golden Moonfall low-spec diffuse fallback: {changed} authored metallic texels");
    }
}
