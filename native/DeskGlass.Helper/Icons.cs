using System.Runtime.InteropServices;
using System.Runtime.InteropServices.Marshalling;
using System.Text.Json;

namespace DeskGlass.Helper;

[StructLayout(LayoutKind.Sequential)]
internal struct NativeSize
{
    public int Width;
    public int Height;
}

[GeneratedComInterface, Guid("BCC18B79-BA16-442F-80C4-8A59C30C463B")]
internal partial interface IShellItemImageFactory
{
    [PreserveSig] int GetImage(NativeSize size, int flags, out nint bitmap);
}

[StructLayout(LayoutKind.Sequential)]
internal struct BitmapInfoHeader
{
    public int Size, Width, Height;
    public short Planes, BitCount;
    public int Compression, SizeImage, XPelsPerMeter, YPelsPerMeter, ColorsUsed, ColorsImportant;
    // Espaço para a paleta que o GetDIBits pode escrever.
    public int Palette0, Palette1, Palette2, Palette3;
}

/// <summary>Ícones grandes do Windows (o mesmo que o Explorer mostra), sem miniatura nem seta.</summary>
internal static partial class Icons
{
    private const int IconOnly = 0x4;
    private const int ScaleUp = 0x100;
    private const int Small = 48;

    [LibraryImport("shell32.dll", StringMarshalling = StringMarshalling.Utf16)]
    private static partial int SHCreateItemFromParsingName(
        string path, nint bindContext, in Guid iid,
        [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory? item);

    [LibraryImport("user32.dll")]
    private static partial nint GetDC(nint hwnd);

    [LibraryImport("user32.dll")]
    private static partial int ReleaseDC(nint hwnd, nint dc);

    [LibraryImport("gdi32.dll")]
    private static unsafe partial int GetDIBits(
        nint dc, nint bitmap, uint start, uint lines, byte* bits, BitmapInfoHeader* info, uint usage);

    [LibraryImport("gdi32.dll")]
    private static partial int DeleteObject(nint handle);

    /// <summary>{"path","size"} → {"size","data"}: BGRA pré-multiplicado, de cima para baixo.</summary>
    public static (int Size, byte[] Data) Get(JsonElement p)
    {
        var path = p.GetProperty("path").GetString() ?? "";
        var size = Math.Clamp(p.GetProperty("size").GetInt32(), 16, 256);
        (int Size, byte[] Data) icon = (0, []);
        Exception? failure = null;
        // Extensões do Explorer exigem STA. Uma que trave só prende esta thread.
        var thread = new Thread(() =>
        {
            try { icon = ReadBest(path, size); }
            catch (Exception ex) { failure = ex; }
        }) { IsBackground = true };
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        if (!thread.Join(TimeSpan.FromSeconds(8))) throw new HelperException("failed", "O ícone demorou demais");
        if (failure is not null) throw new HelperException("not-found", failure.Message);
        Premultiply(icon.Data);
        return icon;
    }

    /// <summary>
    /// Quem só tem ícone pequeno (ex.: jogos da Steam) volta centralizado numa moldura: nesse caso
    /// vale mais o ícone pequeno, que o card amplia.
    /// </summary>
    private static (int, byte[]) ReadBest(string path, int size)
    {
        var large = Read(path, size);
        if (size <= Small * 2) return (size, large);
        var small = Read(path, Small);
        return IsFramed(large, size, small) ? (Small, small) : (size, large);
    }

    /// <summary>O miolo da imagem grande é igual à pequena, ponto a ponto?</summary>
    private static bool IsFramed(byte[] large, int size, byte[] small)
    {
        var offset = (size - Small) / 2;
        long difference = 0;
        for (var y = 0; y < Small; y++)
            for (var x = 0; x < Small * 4; x++)
                difference += Math.Abs(small[y * Small * 4 + x] - large[((y + offset) * size + offset) * 4 + x]);
        return difference < small.Length * 3L;
    }

    /// <summary>O Windows devolve cor e transparência separadas; o Chromium espera misturadas.</summary>
    private static void Premultiply(byte[] data)
    {
        for (var i = 0; i < data.Length; i += 4)
        {
            // Já misturada (nenhuma cor passa da transparência) em alguns ícones: não repete.
            if (data[i] > data[i + 3] || data[i + 1] > data[i + 3] || data[i + 2] > data[i + 3])
            {
                for (var j = 0; j < data.Length; j += 4)
                    for (var c = 0; c < 3; c++) data[j + c] = (byte)(data[j + c] * data[j + 3] / 255);
                return;
            }
        }
    }

    private static unsafe byte[] Read(string path, int size)
    {
        var iid = typeof(IShellItemImageFactory).GUID;
        Marshal.ThrowExceptionForHR(SHCreateItemFromParsingName(path, 0, iid, out var item));
        Marshal.ThrowExceptionForHR(
            item!.GetImage(new NativeSize { Width = size, Height = size }, IconOnly | ScaleUp, out var bitmap));
        var dc = GetDC(0);
        try
        {
            var info = new BitmapInfoHeader
            {
                Size = 40, Width = size, Height = -size, Planes = 1, BitCount = 32,
            };
            var data = new byte[size * size * 4];
            fixed (byte* bits = data)
            {
                if (GetDIBits(dc, bitmap, 0, (uint)size, bits, &info, 0) == 0)
                    throw new InvalidOperationException("GetDIBits falhou");
            }
            return data;
        }
        finally
        {
            ReleaseDC(0, dc);
            DeleteObject(bitmap);
        }
    }
}
