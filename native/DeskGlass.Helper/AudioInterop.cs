using System.Runtime.InteropServices;
using System.Runtime.InteropServices.Marshalling;

namespace DeskGlass.Helper;

// Interfaces COM do Core Audio (mmdeviceapi.h, endpointvolume.h, audiopolicy.h). A ordem dos
// métodos é a da vtable: os que não usamos ficam declarados só para guardar o lugar.

[GeneratedComInterface, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
internal partial interface IMMDeviceEnumerator
{
    IMMDeviceCollection EnumAudioEndpoints(int dataFlow, int stateMask);
    [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice? device);
    IMMDevice GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id);
}

[GeneratedComInterface, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E")]
internal partial interface IMMDeviceCollection
{
    int GetCount();
    IMMDevice Item(int index);
}

[GeneratedComInterface, Guid("D666063F-1587-4E43-81F1-B948E807363F")]
internal partial interface IMMDevice
{
    [return: MarshalAs(UnmanagedType.Interface)]
    object Activate(in Guid iid, uint clsContext, nint activationParams);
    IPropertyStore OpenPropertyStore(uint access);
    [return: MarshalAs(UnmanagedType.LPWStr)]
    string GetId();
    int GetState();
}

[StructLayout(LayoutKind.Sequential)]
internal struct PropertyKey
{
    public Guid FormatId;
    public int PropertyId;
}

/// <summary>PROPVARIANT (24 bytes em x64); só lemos VT_LPWSTR.</summary>
[StructLayout(LayoutKind.Sequential)]
internal struct PropVariant
{
    public ushort Type;
    public ushort Reserved1, Reserved2, Reserved3;
    public nint Value;
    public nint Value2;
}

[GeneratedComInterface, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
internal partial interface IPropertyStore
{
    int GetCount();
    PropertyKey GetAt(int index);
    PropVariant GetValue(in PropertyKey key);
}

[GeneratedComInterface, Guid("5CDF2C82-841E-4546-9722-0CF74078229A")]
internal partial interface IAudioEndpointVolume
{
    void RegisterControlChangeNotify(nint notify);
    void UnregisterControlChangeNotify(nint notify);
    int GetChannelCount();
    void SetMasterVolumeLevel(float db, in Guid context);
    void SetMasterVolumeLevelScalar(float level, in Guid context);
    float GetMasterVolumeLevel();
    float GetMasterVolumeLevelScalar();
    void SetChannelVolumeLevel(uint channel, float db, in Guid context);
    void SetChannelVolumeLevelScalar(uint channel, float level, in Guid context);
    float GetChannelVolumeLevel(uint channel);
    float GetChannelVolumeLevelScalar(uint channel);
    // Devolve S_FALSE quando o mudo já estava como pedido.
    void SetMute(int mute, in Guid context);
    int GetMute();
}

[GeneratedComInterface, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F")]
internal partial interface IAudioSessionManager2
{
    nint GetAudioSessionControl(nint sessionId, uint flags);
    nint GetSimpleAudioVolume(nint sessionId, uint flags);
    IAudioSessionEnumerator GetSessionEnumerator();
}

[GeneratedComInterface, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8")]
internal partial interface IAudioSessionEnumerator
{
    int GetCount();
    [return: MarshalAs(UnmanagedType.Interface)]
    object GetSession(int index);
}

/// <summary>IAudioSessionControl + IAudioSessionControl2 numa vtable só.</summary>
[GeneratedComInterface, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D")]
internal partial interface IAudioSessionControl2
{
    int GetState();
    [return: MarshalAs(UnmanagedType.LPWStr)]
    string GetDisplayName();
    void SetDisplayName(nint name, in Guid context);
    nint GetIconPath();
    void SetIconPath(nint path, in Guid context);
    Guid GetGroupingParam();
    void SetGroupingParam(in Guid group, in Guid context);
    void RegisterAudioSessionNotification(nint events);
    void UnregisterAudioSessionNotification(nint events);
    nint GetSessionIdentifier();
    nint GetSessionInstanceIdentifier();
    // AUDCLNT_S_NO_SINGLE_PROCESS é um código de sucesso: o pid vem mesmo assim.
    [PreserveSig] int GetProcessId(out uint pid);
    [PreserveSig] int IsSystemSoundsSession();
}

[GeneratedComInterface, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8")]
internal partial interface ISimpleAudioVolume
{
    void SetMasterVolume(float level, in Guid context);
    float GetMasterVolume();
    void SetMute(int mute, in Guid context);
    int GetMute();
}

/// <summary>
/// Não documentada pela Microsoft (não há API pública para trocar a saída padrão), mas estável
/// desde o Windows 7 e usada pelos programas de troca de áudio conhecidos.
/// </summary>
[GeneratedComInterface, Guid("F8679F50-850A-41CF-9C72-430F290290C8")]
internal partial interface IPolicyConfig
{
    void GetMixFormat();
    void GetDeviceFormat();
    void ResetDeviceFormat();
    void SetDeviceFormat();
    void GetProcessingPeriod();
    void SetProcessingPeriod();
    void GetShareMode();
    void SetShareMode();
    void GetPropertyValue();
    void SetPropertyValue();
    void SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string deviceId, int role);
}

internal static partial class Native
{
    [LibraryImport("ole32.dll")]
    private static partial int CoCreateInstance(
        in Guid clsid, nint outer, uint context, in Guid iid,
        [MarshalAs(UnmanagedType.Interface)] out object instance);

    [LibraryImport("ole32.dll")]
    internal static partial int PropVariantClear(ref PropVariant value);

    [LibraryImport("kernel32.dll", SetLastError = true)]
    private static partial nint OpenProcess(uint access, [MarshalAs(UnmanagedType.Bool)] bool inherit, uint pid);

    [LibraryImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool CloseHandle(nint handle);

    [LibraryImport("kernel32.dll", EntryPoint = "QueryFullProcessImageNameW", SetLastError = true,
        StringMarshalling = StringMarshalling.Utf16)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool QueryFullProcessImageName(nint process, uint flags, [Out] char[] name, ref uint size);

    private const uint ClsContextAll = 23;
    private const uint ProcessQueryLimitedInformation = 0x1000;

    internal static T Create<T>(Guid clsid) where T : class
    {
        Marshal.ThrowExceptionForHR(CoCreateInstance(clsid, 0, ClsContextAll, typeof(T).GUID, out var instance));
        return (T)instance;
    }

    internal static T Activate<T>(IMMDevice device) where T : class =>
        (T)device.Activate(typeof(T).GUID, ClsContextAll, 0);

    /// <summary>Caminho do executável, ou null se o processo acabou ou é protegido.</summary>
    internal static string? ProcessPath(uint pid)
    {
        var handle = OpenProcess(ProcessQueryLimitedInformation, false, pid);
        if (handle == 0) return null;
        try
        {
            var buffer = new char[1024];
            var size = (uint)buffer.Length;
            return QueryFullProcessImageName(handle, 0, buffer, ref size) ? new string(buffer, 0, (int)size) : null;
        }
        finally
        {
            CloseHandle(handle);
        }
    }
}
