using System.Collections.Concurrent;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;

namespace DeskGlass.Helper;

/// <summary>Volume geral, volume por aplicativo e saída de áudio (Core Audio).</summary>
public static class Audio
{
    private const int Render = 0;
    private const int StateActive = 1;
    private const int SessionActive = 1;
    private const int SessionExpired = 2;
    private static readonly Guid EnumeratorClass = new("BCDE0395-E52F-467C-8E3D-C4579291692E");
    private static readonly Guid PolicyConfigClass = new("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9");
    private static readonly PropertyKey FriendlyName = new()
    {
        FormatId = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"),
        PropertyId = 14,
    };
    private static readonly Guid NoContext = Guid.Empty;
    private static readonly ConcurrentDictionary<string, string> Names = new(StringComparer.OrdinalIgnoreCase);

    private sealed record Session(
        string Key, string Name, string? Path, bool Active, bool System, ISimpleAudioVolume Volume);

    private static IMMDeviceEnumerator Enumerator() => Native.Create<IMMDeviceEnumerator>(EnumeratorClass);

    /// <summary>Saída padrão, ou null se não há nenhuma ligada.</summary>
    private static IMMDevice? DefaultDevice(IMMDeviceEnumerator devices) =>
        devices.GetDefaultAudioEndpoint(Render, 1, out var device) >= 0 ? device : null;

    private static IEnumerable<IMMDevice> Outputs(IMMDeviceEnumerator devices)
    {
        var all = devices.EnumAudioEndpoints(Render, StateActive);
        var count = all.GetCount();
        for (var i = 0; i < count; i++) yield return all.Item(i);
    }

    private static string DeviceName(IMMDevice device)
    {
        var value = device.OpenPropertyStore(0).GetValue(FriendlyName);
        try
        {
            return value.Type == 31 ? Marshal.PtrToStringUni(value.Value) ?? "" : "";
        }
        finally
        {
            Native.PropVariantClear(ref value);
        }
    }

    /// <summary>Nome do programa como o Windows mostra (descrição do executável).</summary>
    private static string ProgramName(string path) => Names.GetOrAdd(path, static p =>
    {
        try
        {
            var description = FileVersionInfo.GetVersionInfo(p).FileDescription?.Trim();
            if (!string.IsNullOrEmpty(description)) return description;
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return Path.GetFileNameWithoutExtension(p);
    });

    /// <summary>
    /// Sessões de todas as saídas ligadas: um programa pode tocar numa saída que não é a padrão.
    /// Uma sessão que some no meio da leitura é ignorada.
    /// </summary>
    private static List<Session> Sessions(IMMDeviceEnumerator devices)
    {
        var found = new List<Session>();
        foreach (var device in Outputs(devices))
        {
            IAudioSessionEnumerator sessions;
            int count;
            try
            {
                sessions = Native.Activate<IAudioSessionManager2>(device).GetSessionEnumerator();
                count = sessions.GetCount();
            }
            catch (COMException) { continue; }
            for (var i = 0; i < count; i++)
            {
                try
                {
                    var session = sessions.GetSession(i);
                    var control = (IAudioSessionControl2)session;
                    var state = control.GetState();
                    if (state == SessionExpired) continue;
                    var system = control.IsSystemSoundsSession() == 0;
                    control.GetProcessId(out var pid);
                    var path = system || pid == 0 ? null : Native.ProcessPath(pid);
                    var key = system ? "system" : path?.ToLowerInvariant() ?? $"pid:{pid}";
                    var name = system ? "" : path is null ? control.GetDisplayName() : ProgramName(path);
                    found.Add(new Session(
                        key, name, path, state == SessionActive, system, (ISimpleAudioVolume)session));
                }
                catch (COMException) { }
            }
        }
        return found;
    }

    public static void WriteState(Utf8JsonWriter w)
    {
        var devices = Enumerator();
        var current = DefaultDevice(devices);
        var currentId = current?.GetId();

        w.WriteStartObject();
        w.WriteStartArray("devices");
        foreach (var device in Outputs(devices))
        {
            var id = device.GetId();
            w.WriteStartObject();
            w.WriteString("id", id);
            w.WriteString("name", DeviceName(device));
            w.WriteBoolean("isDefault", id == currentId);
            w.WriteEndObject();
        }
        w.WriteEndArray();

        if (current is null) w.WriteNull("master");
        else
        {
            var volume = Native.Activate<IAudioEndpointVolume>(current);
            w.WriteStartObject("master");
            w.WriteNumber("volume", volume.GetMasterVolumeLevelScalar());
            w.WriteBoolean("muted", volume.GetMute() != 0);
            w.WriteEndObject();
        }

        w.WriteStartArray("sessions");
        foreach (var s in Sessions(devices))
        {
            float level;
            bool muted;
            try
            {
                level = s.Volume.GetMasterVolume();
                muted = s.Volume.GetMute() != 0;
            }
            catch (COMException) { continue; }
            w.WriteStartObject();
            w.WriteString("key", s.Key);
            w.WriteString("name", s.Name);
            w.WriteString("path", s.Path);
            w.WriteBoolean("active", s.Active);
            w.WriteBoolean("system", s.System);
            w.WriteNumber("volume", level);
            w.WriteBoolean("muted", muted);
            w.WriteEndObject();
        }
        w.WriteEndArray();
        w.WriteEndObject();
    }

    private static (float? Volume, bool? Muted) Change(JsonElement p)
    {
        float? volume = p.TryGetProperty("volume", out var v) ? Math.Clamp(v.GetSingle(), 0f, 1f) : null;
        bool? muted = p.TryGetProperty("muted", out var m) ? m.GetBoolean() : null;
        return (volume, muted);
    }

    public static void SetMaster(JsonElement p)
    {
        var (level, muted) = Change(p);
        var device = DefaultDevice(Enumerator()) ?? throw new HelperException("not-found", "Nenhuma saída de áudio");
        var volume = Native.Activate<IAudioEndpointVolume>(device);
        if (level is float l) volume.SetMasterVolumeLevelScalar(l, NoContext);
        if (muted is bool m) volume.SetMute(m ? 1 : 0, NoContext);
    }

    /// <summary>Aplica a todas as sessões do programa (um navegador pode ter várias).</summary>
    public static void SetApp(JsonElement p)
    {
        var key = p.GetProperty("key").GetString();
        var (level, muted) = Change(p);
        var matches = Sessions(Enumerator()).Where(s => s.Key == key).ToList();
        if (matches.Count == 0) throw new HelperException("not-found", "O programa não está mais com áudio aberto");
        foreach (var s in matches)
        {
            if (level is float l) s.Volume.SetMasterVolume(l, NoContext);
            if (muted is bool m) s.Volume.SetMute(m ? 1 : 0, NoContext);
        }
    }

    /// <summary>
    /// Troca a saída padrão de mídia e do sistema (papéis 0 e 1), como faz a barra de tarefas do
    /// Windows. A saída de chamadas (papel 2) é uma escolha à parte do usuário: não mexemos nela.
    /// </summary>
    public static void SetDevice(JsonElement p)
    {
        var id = p.GetProperty("id").GetString() ?? "";
        if (!Outputs(Enumerator()).Any(d => d.GetId() == id))
            throw new HelperException("not-found", "Saída de áudio não encontrada");
        var policy = Native.Create<IPolicyConfig>(PolicyConfigClass);
        for (var role = 0; role < 2; role++) policy.SetDefaultEndpoint(id, role);
    }
}
