using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Win32.SafeHandles;

namespace DeskGlass.Helper;

/// <summary>
/// Contadores de CPU, GPU e memória, e as temperaturas que o PC informa sem administrador e sem
/// instalar driver. Só leitura; sem estado: quem chama compara duas amostras para achar o uso.
/// </summary>
internal static unsafe partial class Hardware
{
    public static void WriteSample(Utf8JsonWriter w)
    {
        w.WriteStartObject();
        w.WriteNumber("at", Stopwatch.GetTimestamp() * 1000.0 / Stopwatch.Frequency);
        WriteCpu(w);
        WriteGpu(w);
        WriteMemory(w);
        w.WriteEndObject();
    }

    private static void WriteTemperature(Utf8JsonWriter w, double celsius)
    {
        // Zero ou um valor absurdo é como os drivers dizem "não tenho este sensor".
        if (celsius is > 0 and <= 125) w.WriteNumber("temperature", celsius);
        else w.WriteNull("temperature");
    }

    // ---- CPU e memória -------------------------------------------------------------------------

    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Length, Load;
        public ulong TotalPhys, AvailPhys, TotalPageFile, AvailPageFile, TotalVirtual, AvailVirtual, AvailExtended;
    }

    [LibraryImport("kernel32.dll", SetLastError = true)]
    private static partial int GetSystemTimes(out long idle, out long kernel, out long user);

    [LibraryImport("kernel32.dll", SetLastError = true)]
    private static partial int GlobalMemoryStatusEx(ref MemoryStatus status);

    private static void WriteCpu(Utf8JsonWriter w)
    {
        if (GetSystemTimes(out var idle, out var kernel, out var user) == 0)
            throw new HelperException("failed", "O Windows não informou o uso da CPU");
        w.WriteStartObject("cpu");
        w.WriteNumber("idle", idle);
        // O tempo de kernel já inclui o ocioso.
        w.WriteNumber("total", kernel + user);
        WriteTemperature(w, AsusCpuTemperature());
        w.WriteEndObject();
    }

    private static void WriteMemory(Utf8JsonWriter w)
    {
        var status = new MemoryStatus { Length = (uint)sizeof(MemoryStatus) };
        if (GlobalMemoryStatusEx(ref status) == 0)
            throw new HelperException("failed", "O Windows não informou o uso da memória");
        w.WriteStartObject("memory");
        w.WriteNumber("totalBytes", status.TotalPhys);
        w.WriteNumber("availableBytes", status.AvailPhys);
        w.WriteEndObject();
    }

    // ---- Temperatura da CPU --------------------------------------------------------------------

    private const uint AsusCall = 0x0022240C;
    private const uint AsusReadStatus = 0x53545344; // "DSTS": consulta, nunca altera nada
    private const uint AsusCpuSensor = 0x00120094;
    private const uint AsusPresent = 0x10000;

    [LibraryImport("kernel32.dll", EntryPoint = "CreateFileW", SetLastError = true,
        StringMarshalling = StringMarshalling.Utf16)]
    private static partial SafeFileHandle CreateFile(
        string name, uint access, uint share, nint security, uint disposition, uint flags, nint template);

    [LibraryImport("kernel32.dll", SetLastError = true)]
    private static partial int DeviceIoControl(
        SafeFileHandle device, uint code, void* input, uint inputSize, void* output, uint outputSize,
        out uint returned, nint overlapped);

    /// <summary>
    /// O Windows não expõe a temperatura da CPU a programas comuns (ler o sensor exige um driver de
    /// kernel) e a "zona térmica" dele costuma ser um valor fixo. PCs ASUS já trazem um driver da
    /// fabricante que responde sem administrador; nos outros a leitura fica em branco (0).
    /// </summary>
    private static double AsusCpuTemperature()
    {
        const uint shareReadWrite = 3, openExisting = 3;
        using var device = CreateFile(@"\\.\ATKACPI", 0, shareReadWrite, 0, openExisting, 0, 0);
        if (device.IsInvalid) return 0;
        var input = stackalloc uint[] { AsusReadStatus, 8, AsusCpuSensor, 0 };
        var output = stackalloc uint[4];
        new Span<uint>(output, 4).Clear();
        if (DeviceIoControl(device, AsusCall, input, 16, output, 16, out _, 0) == 0) return 0;
        return (output[0] & AsusPresent) != 0 ? output[0] & 0xFFFF : 0;
    }

    // ---- GPU -----------------------------------------------------------------------------------
    // As mesmas consultas ao núcleo gráfico do Windows que o Gerenciador de Tarefas usa (d3dkmthk.h):
    // valem para qualquer fabricante.

    private const int InfoSegmentSize = 3;
    private const int InfoAdapterType = 15;
    private const int InfoPerfData = 62;
    private const uint TypeRender = 1 << 0, TypeSoftware = 1 << 2, TypeIndirectDisplay = 1 << 6;

    /// <summary>D3DKMT_QUERYSTATISTICS: tipo, LUID, processo, resultado (união de 776 bytes) e nó.</summary>
    private const int StatsSize = 808, StatsLuid = 4, StatsResult = 24, StatsNode = 800;
    private const int StatsAdapter = 0, StatsOfNode = 5;

    [StructLayout(LayoutKind.Sequential)]
    private struct EnumAdapters { public uint Count; public AdapterInfo* Adapters; }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    private struct AdapterInfo { public uint Handle; public long Luid; public uint Sources; public int MoveRegions; }

    [StructLayout(LayoutKind.Sequential)]
    private struct QueryInfo { public uint Handle; public int Type; public void* Data; public uint Size; }

    [StructLayout(LayoutKind.Sequential)]
    private struct SegmentSize { public ulong DedicatedVideo, DedicatedSystem, SharedSystem; }

    [StructLayout(LayoutKind.Sequential)]
    private struct PerfData
    {
        public uint PhysicalAdapter;
        public ulong MemoryFrequency, MaxMemoryFrequency, MaxMemoryFrequencyOc, MemoryBandwidth, PcieBandwidth;
        public uint FanRpm, Power;
        /// <summary>Décimos de grau Celsius.</summary>
        public uint Temperature;
        public byte PowerStateOverride;
    }

    [LibraryImport("gdi32.dll")]
    private static partial int D3DKMTEnumAdapters2(EnumAdapters* request);

    [LibraryImport("gdi32.dll")]
    private static partial int D3DKMTQueryAdapterInfo(QueryInfo* request);

    [LibraryImport("gdi32.dll")]
    private static partial int D3DKMTQueryStatistics(byte* request);

    [LibraryImport("gdi32.dll")]
    private static partial int D3DKMTCloseAdapter(uint* handle);

    private static bool Query<T>(uint adapter, int type, T* data) where T : unmanaged
    {
        var request = new QueryInfo { Handle = adapter, Type = type, Data = data, Size = (uint)sizeof(T) };
        return D3DKMTQueryAdapterInfo(&request) == 0;
    }

    /// <summary>A placa principal: a que tem mais memória dedicada (num notebook, a dedicada).</summary>
    private static void WriteGpu(Utf8JsonWriter w)
    {
        var request = new EnumAdapters();
        if (D3DKMTEnumAdapters2(&request) != 0 || request.Count == 0)
        {
            w.WriteNull("gpu");
            return;
        }
        var adapters = new AdapterInfo[request.Count];
        fixed (AdapterInfo* list = adapters)
        {
            request.Adapters = list;
            var count = D3DKMTEnumAdapters2(&request) == 0 ? (int)request.Count : 0;
            try
            {
                AdapterInfo? best = null;
                ulong bestMemory = 0;
                for (var i = 0; i < count; i++)
                {
                    uint type;
                    SegmentSize memory;
                    if (!Query(list[i].Handle, InfoAdapterType, &type)) continue;
                    if ((type & TypeRender) == 0 || (type & (TypeSoftware | TypeIndirectDisplay)) != 0) continue;
                    if (!Query(list[i].Handle, InfoSegmentSize, &memory)) continue;
                    if (best is not null && memory.DedicatedVideo <= bestMemory) continue;
                    best = list[i];
                    bestMemory = memory.DedicatedVideo;
                }
                if (best is AdapterInfo gpu) WriteGpu(w, gpu);
                else w.WriteNull("gpu");
            }
            finally
            {
                for (var i = 0; i < count; i++) D3DKMTCloseAdapter(&list[i].Handle);
            }
        }
    }

    private static void WriteGpu(Utf8JsonWriter w, AdapterInfo gpu)
    {
        w.WriteStartObject("gpu");
        w.WriteString("id", gpu.Luid.ToString("x"));

        var stats = stackalloc byte[StatsSize];
        // Tempo ocupado de cada motor (3D, cópia, vídeo…), em unidades de 100 ns.
        w.WriteStartArray("engines");
        var nodes = QueryStats(stats, gpu.Luid, StatsAdapter, 0) ? *(uint*)(stats + StatsResult + 4) : 0;
        for (uint node = 0; node < nodes; node++)
            w.WriteNumberValue(QueryStats(stats, gpu.Luid, StatsOfNode, node) ? *(long*)(stats + StatsResult) : 0);
        w.WriteEndArray();

        PerfData perf = default;
        WriteTemperature(w, Query(gpu.Handle, InfoPerfData, &perf) ? perf.Temperature / 10.0 : 0);
        w.WriteEndObject();
    }

    private static bool QueryStats(byte* stats, long luid, int type, uint node)
    {
        new Span<byte>(stats, StatsSize).Clear();
        *(int*)stats = type;
        *(long*)(stats + StatsLuid) = luid;
        *(uint*)(stats + StatsNode) = node;
        return D3DKMTQueryStatistics(stats) == 0;
    }
}
